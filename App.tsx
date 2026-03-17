import React, { useState, useEffect } from 'react';
import { GameState, TournamentStage, Question, LifelineState, MatchState } from './types';
import { parentingQuestions } from './data/questions';
import { Trophy, Users, HelpCircle, RefreshCw, Play, CheckCircle2, XCircle, ShieldCheck, HeartHandshake, Star } from 'lucide-react';
import confetti from 'canvas-confetti';

const QUESTIONS_PER_MATCH = 16;
const PASSING_SCORE = 10;

const STAGE_NAMES = {
  [TournamentStage.SEMI_FINAL]: 'نصف النهائي',
  [TournamentStage.FINAL]: 'النهائي',
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [playerName, setPlayerName] = useState('');
  const [totalScore, setTotalScore] = useState(0);
  const [matchState, setMatchState] = useState<MatchState | null>(null);
  const [tournamentQuestions, setTournamentQuestions] = useState<Question[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [lifelines, setLifelines] = useState<LifelineState>({
    fiftyFifty: false,
    audiencePoll: false,
    secondChance: false,
  });
  const [hiddenOptions, setHiddenOptions] = useState<number[]>([]);
  const [audienceVotes, setAudienceVotes] = useState<number[] | null>(null);
  const [usedSecondChance, setUsedSecondChance] = useState(false);

  const shuffleQuestionOptions = (question: Question): Question => {
    const optionsWithIndex = question.options.map((opt, index) => ({
      text: opt,
      isCorrect: index === question.correctAnswerIndex
    }));
    
    // Shuffle the options
    const shuffledOptions = optionsWithIndex.sort(() => 0.5 - Math.random());
    
    return {
      ...question,
      options: shuffledOptions.map(o => o.text),
      correctAnswerIndex: shuffledOptions.findIndex(o => o.isCorrect)
    };
  };

  const startTournament = () => {
    const shuffled = [...parentingQuestions].sort(() => 0.5 - Math.random());
    const selectedQuestions = shuffled.slice(0, 32).map(shuffleQuestionOptions);
    setTournamentQuestions(selectedQuestions);
    
    setLifelines({ fiftyFifty: false, audiencePoll: false, secondChance: false });
    setTotalScore(0);
    startMatch(TournamentStage.SEMI_FINAL, selectedQuestions.slice(0, 16));
  };

  const savePlayerRecord = (finalStage: TournamentStage, isWin: boolean, currentMatchScore: number) => {
    const records = JSON.parse(localStorage.getItem('tournament_records') || '[]');
    const finalScore = totalScore + currentMatchScore;
    
    let stageName = STAGE_NAMES[finalStage];
    if (isWin && finalStage === TournamentStage.FINAL) {
      stageName = 'بطلة الدوري';
    }

    records.push({
      name: playerName,
      date: new Date().toLocaleString('ar-EG'),
      score: finalScore,
      stage: stageName
    });
    localStorage.setItem('tournament_records', JSON.stringify(records));
  };

  const exportToCSV = () => {
    const records = JSON.parse(localStorage.getItem('tournament_records') || '[]');
    if (records.length === 0) {
      alert('لا توجد بيانات مسجلة بعد.');
      return;
    }

    let csvContent = '\uFEFF'; // BOM for UTF-8
    csvContent += 'اسم المتسابق,النتيجة\n';
    
    records.forEach((r: any) => {
      const safeName = `"${r.name.replace(/"/g, '""')}"`;
      const safeScore = `"${r.score}"`;
      csvContent += `${safeName},${safeScore}\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'بيانات_المشتركين.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const startMatch = (stage: TournamentStage, questions: Question[]) => {
    setMatchState({
      stage,
      questions,
      currentQuestionIndex: 0,
      score: 0,
    });
    resetQuestionState();
    setGameState(GameState.PLAYING);
  };

  const resetQuestionState = () => {
    setSelectedOption(null);
    setIsAnswerRevealed(false);
    setHiddenOptions([]);
    setAudienceVotes(null);
    setUsedSecondChance(false);
  };

  const currentQuestion = matchState?.questions[matchState.currentQuestionIndex];

  const handleAnswer = (index: number) => {
    if (isAnswerRevealed || !currentQuestion || !matchState) return;
    
    const isCorrect = index === currentQuestion.correctAnswerIndex;

    if (!isCorrect && lifelines.secondChance && !usedSecondChance) {
      // Use second chance automatically
      setUsedSecondChance(true);
      setLifelines(prev => ({ ...prev, secondChance: true }));
      // Just hide the wrong option
      setHiddenOptions(prev => [...prev, index]);
      return;
    }

    setSelectedOption(index);
    setIsAnswerRevealed(true);
    
    if (isCorrect) {
      setMatchState(prev => prev ? { ...prev, score: prev.score + 1 } : null);
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#10b981', '#fbbf24', '#ffffff']
      });
    }
  };

  const handleNext = () => {
    if (!matchState) return;

    if (matchState.currentQuestionIndex < matchState.questions.length - 1) {
      setMatchState(prev => prev ? { ...prev, currentQuestionIndex: prev.currentQuestionIndex + 1 } : null);
      resetQuestionState();
    } else {
      setGameState(GameState.MATCH_RESULT);
      if (matchState.score >= PASSING_SCORE && matchState.stage === TournamentStage.FINAL) {
        savePlayerRecord(matchState.stage, true, matchState.score);
        setGameState(GameState.TOURNAMENT_WON);
        confetti({
          particleCount: 200,
          spread: 120,
          origin: { y: 0.6 },
          colors: ['#fbbf24', '#f59e0b', '#d97706']
        });
      } else if (matchState.score < PASSING_SCORE) {
        savePlayerRecord(matchState.stage, false, matchState.score);
        setGameState(GameState.GAME_OVER);
      }
    }
  };

  const handleNextStage = () => {
    if (!matchState) return;
    setTotalScore(prev => prev + matchState.score);
    const nextStage = matchState.stage + 1;
    startMatch(nextStage as TournamentStage, tournamentQuestions.slice(16, 32));
  };

  const useFiftyFifty = () => {
    if (lifelines.fiftyFifty || isAnswerRevealed || !currentQuestion) return;
    
    const correctIndex = currentQuestion.correctAnswerIndex;
    const wrongIndices = currentQuestion.options
      .map((_, idx) => idx)
      .filter(idx => idx !== correctIndex && !hiddenOptions.includes(idx));
    
    const toHide = wrongIndices.sort(() => 0.5 - Math.random()).slice(0, 2);
    
    setHiddenOptions(prev => [...prev, ...toHide]);
    setLifelines(prev => ({ ...prev, fiftyFifty: true }));
  };

  const useAudience = () => {
    if (lifelines.audiencePoll || isAnswerRevealed || !currentQuestion) return;
    setLifelines(prev => ({ ...prev, audiencePoll: true }));
    
    const correctIndex = currentQuestion.correctAnswerIndex;
    const votes = currentQuestion.options.map((_, idx) => {
        if (hiddenOptions.includes(idx)) return 0;
        if (idx === correctIndex) return 60 + Math.floor(Math.random() * 25);
        return Math.floor(Math.random() * 15);
    });
    
    // Normalize to 100%
    const total = votes.reduce((a, b) => a + b, 0);
    const normalizedVotes = votes.map(v => Math.round((v / total) * 100));
    
    setAudienceVotes(normalizedVotes);
  };

  const getOptionLabel = (index: number) => {
    const labels = ['أ', 'ب', 'ج', 'د'];
    return labels[index] || '?';
  };

  const renderMenu = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-b from-emerald-900 to-emerald-950 text-emerald-50">
      <div className="bg-white/5 backdrop-blur-md p-8 md:p-12 rounded-3xl shadow-2xl max-w-2xl w-full border border-emerald-800/50 text-center">
        <div className="flex justify-center mb-6">
           <div className="w-24 h-24 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full flex items-center justify-center shadow-lg shadow-amber-500/20">
             <Trophy className="w-12 h-12 text-white" />
           </div>
        </div>
        <h1 className="text-4xl md:text-5xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-500 py-2 leading-tight">
          دوري التربية الإيجابية
        </h1>
        <p className="text-emerald-200/80 mb-8 text-lg leading-relaxed">
          رحلة ممتعة للأمهات والآباء لاختبار وتطوير مهارات التربية الإيجابية. 
          أجيبي على الأسئلة، تأهلي للأدوار المتقدمة، واربحي كأس البطولة!
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10 text-right">
          <div className="bg-emerald-800/30 p-4 rounded-xl border border-emerald-700/50 flex flex-col items-center">
            <ShieldCheck className="w-8 h-8 text-emerald-400 mb-2" />
            <span className="font-semibold">أسئلة علمية</span>
          </div>
          <div className="bg-emerald-800/30 p-4 rounded-xl border border-emerald-700/50 flex flex-col items-center">
            <HeartHandshake className="w-8 h-8 text-emerald-400 mb-2" />
            <span className="font-semibold">توجيهات تربوية</span>
          </div>
          <div className="bg-emerald-800/30 p-4 rounded-xl border border-emerald-700/50 flex flex-col items-center">
            <Star className="w-8 h-8 text-emerald-400 mb-2" />
            <span className="font-semibold">تحدي ممتع</span>
          </div>
        </div>

        <button 
          onClick={() => setGameState(GameState.REGISTRATION)} 
          className="group relative inline-flex items-center justify-center px-8 py-4 font-bold text-emerald-900 bg-gradient-to-r from-amber-400 to-amber-500 rounded-full hover:from-amber-300 hover:to-amber-400 transition-all shadow-xl hover:shadow-amber-500/30 hover:-translate-y-1"
        >
          <Play className="w-6 h-6 ml-2 fill-current" />
          <span className="text-xl">ابدأ البطولة الآن</span>
        </button>
        
        {/* Hidden button for exporting data */}
        <button 
          onClick={exportToCSV} 
          className="fixed bottom-0 left-0 w-16 h-16 opacity-0 z-50 cursor-default" 
          title="تصدير البيانات"
        />
      </div>
    </div>
  );

  const renderRegistration = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-b from-emerald-900 to-emerald-950 text-emerald-50">
      <div className="bg-white/5 backdrop-blur-md p-8 md:p-12 rounded-3xl shadow-2xl max-w-md w-full border border-emerald-800/50 text-center">
        <h2 className="text-3xl font-bold mb-6 text-amber-400">تسجيل الدخول للبطولة</h2>
        <p className="text-emerald-200/80 mb-8">يرجى إدخال اسمك للبدء في المنافسة وحفظ نتيجتك.</p>
        <input 
          type="text" 
          placeholder="أدخلي اسمك هنا..." 
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          className="w-full p-4 rounded-xl bg-emerald-900/50 border border-emerald-700 text-white placeholder-emerald-400/50 mb-6 focus:outline-none focus:border-amber-400 text-center text-lg"
        />
        <button 
          onClick={() => {
            if (playerName.trim()) {
              startTournament();
            }
          }}
          disabled={!playerName.trim()}
          className="w-full py-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-emerald-950 rounded-xl font-bold text-lg transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
        >
          دخول وبدء اللعب
        </button>
      </div>
    </div>
  );

  const renderPlaying = () => {
    if (!currentQuestion || !matchState) return null;

    return (
      <div className="flex flex-col min-h-screen bg-emerald-950 text-emerald-50 p-4 md:p-8">
        {/* Header */}
        <div className="max-w-4xl w-full mx-auto flex justify-between items-center mb-8 bg-emerald-900/50 p-4 rounded-2xl border border-emerald-800">
          <div className="flex items-center gap-3">
            <div className="bg-amber-500/20 p-2 rounded-lg">
              <Trophy className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <div className="text-sm text-emerald-300/70">المرحلة الحالية</div>
              <div className="font-bold text-lg text-amber-400">{STAGE_NAMES[matchState.stage]}</div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {[...Array(QUESTIONS_PER_MATCH)].map((_, i) => (
              <div 
                key={i} 
                className={`w-3 h-3 rounded-full ${
                  i < matchState.currentQuestionIndex ? 'bg-emerald-500' : 
                  i === matchState.currentQuestionIndex ? 'bg-amber-400 animate-pulse' : 'bg-emerald-800'
                }`}
              />
            ))}
          </div>

          <div className="text-left">
            <div className="text-sm text-emerald-300/70">النتيجة</div>
            <div className="font-bold text-lg text-emerald-400">{matchState.score} / {QUESTIONS_PER_MATCH}</div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col">
          {/* Question Card */}
          <div className="bg-white text-emerald-950 p-6 md:p-10 rounded-3xl shadow-2xl mb-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100 rounded-bl-full -z-10 opacity-50"></div>
            <h2 className="text-2xl md:text-3xl font-bold leading-relaxed mb-8">
              {currentQuestion.text}
            </h2>

            <div className="grid grid-cols-1 gap-4">
              {currentQuestion.options.map((option, index) => {
                if (hiddenOptions.includes(index)) {
                  return <div key={index} className="hidden"></div>;
                }

                let btnClass = "w-full text-right p-4 md:p-6 rounded-2xl border-2 transition-all text-lg font-medium flex items-center justify-between group ";
                
                if (isAnswerRevealed) {
                  if (index === currentQuestion.correctAnswerIndex) {
                    btnClass += "bg-emerald-100 border-emerald-500 text-emerald-800";
                  } else if (index === selectedOption) {
                    btnClass += "bg-red-50 border-red-400 text-red-800";
                  } else {
                    btnClass += "bg-gray-50 border-gray-200 text-gray-400 opacity-50";
                  }
                } else {
                  btnClass += "bg-white border-emerald-100 hover:border-emerald-400 hover:bg-emerald-50 text-emerald-900 cursor-pointer shadow-sm hover:shadow-md";
                }

                return (
                  <button
                    key={index}
                    onClick={() => handleAnswer(index)}
                    disabled={isAnswerRevealed}
                    className={btnClass}
                  >
                    <div className="flex items-center gap-4">
                      <span className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold ${
                        isAnswerRevealed && index === currentQuestion.correctAnswerIndex ? 'bg-emerald-500 text-white' :
                        isAnswerRevealed && index === selectedOption ? 'bg-red-500 text-white' :
                        'bg-emerald-100 text-emerald-700 group-hover:bg-emerald-200'
                      }`}>
                        {getOptionLabel(index)}
                      </span>
                      <span>{option}</span>
                    </div>
                    
                    {audienceVotes && !isAnswerRevealed && (
                      <span className="text-sm font-bold text-emerald-600 bg-emerald-100 px-3 py-1 rounded-full">
                        {audienceVotes[index]}%
                      </span>
                    )}
                    
                    {isAnswerRevealed && index === currentQuestion.correctAnswerIndex && (
                      <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                    )}
                    {isAnswerRevealed && index === selectedOption && index !== currentQuestion.correctAnswerIndex && (
                      <XCircle className="w-6 h-6 text-red-500" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Controls & Lifelines */}
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 mt-auto">
            <div className="flex gap-3 w-full md:w-auto">
              <button
                onClick={useFiftyFifty}
                disabled={lifelines.fiftyFifty || isAnswerRevealed}
                className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-semibold transition-all ${
                  lifelines.fiftyFifty || isAnswerRevealed
                    ? 'bg-emerald-900/50 text-emerald-700 cursor-not-allowed'
                    : 'bg-emerald-800 text-emerald-200 hover:bg-emerald-700 hover:text-white border border-emerald-700'
                }`}
                title="حذف إجابتين"
              >
                <span className="font-mono font-bold">50:50</span>
              </button>
              
              <button
                onClick={useAudience}
                disabled={lifelines.audiencePoll || isAnswerRevealed}
                className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-semibold transition-all ${
                  lifelines.audiencePoll || isAnswerRevealed
                    ? 'bg-emerald-900/50 text-emerald-700 cursor-not-allowed'
                    : 'bg-emerald-800 text-emerald-200 hover:bg-emerald-700 hover:text-white border border-emerald-700'
                }`}
                title="رأي الجمهور"
              >
                <Users className="w-5 h-5" />
              </button>

              <div 
                className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-semibold transition-all ${
                  lifelines.secondChance
                    ? 'bg-emerald-900/50 text-emerald-700'
                    : 'bg-emerald-800 text-emerald-200 border border-emerald-700'
                }`}
                title="فرصة ثانية (تلقائية)"
              >
                <RefreshCw className="w-5 h-5" />
              </div>
            </div>

            {isAnswerRevealed && (
              <button
                onClick={handleNext}
                className="w-full md:w-auto px-8 py-3 bg-amber-500 hover:bg-amber-400 text-emerald-950 rounded-xl font-bold text-lg transition-all shadow-lg hover:shadow-amber-500/20 hover:-translate-y-0.5"
              >
                {matchState.currentQuestionIndex < matchState.questions.length - 1 ? 'السؤال التالي' : 'إنهاء المباراة'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderMatchResult = () => {
    if (!matchState) return null;
    const passed = matchState.score >= PASSING_SCORE;

    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-emerald-950 text-emerald-50">
        <div className="bg-emerald-900/40 p-8 md:p-12 rounded-3xl shadow-2xl max-w-lg w-full text-center border border-emerald-800">
          {passed ? (
            <>
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-12 h-12 text-emerald-400" />
              </div>
              <h2 className="text-3xl font-bold mb-2 text-emerald-300">تأهل مستحق!</h2>
              <p className="text-emerald-100/80 mb-6">لقد فزت في مباراة {STAGE_NAMES[matchState.stage]}</p>
              
              <div className="bg-emerald-950/50 rounded-2xl p-6 mb-8 border border-emerald-800/50">
                <div className="text-sm text-emerald-400 mb-1">النتيجة</div>
                <div className="text-4xl font-bold text-white">{matchState.score} <span className="text-xl text-emerald-500">/ {QUESTIONS_PER_MATCH}</span></div>
              </div>

              <button 
                onClick={handleNextStage}
                className="w-full py-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-emerald-950 rounded-xl font-bold text-lg transition-all shadow-lg"
              >
                العب المباراة القادمة
              </button>
            </>
          ) : (
            <>
              <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <XCircle className="w-12 h-12 text-red-400" />
              </div>
              <h2 className="text-3xl font-bold mb-2 text-red-300">نهاية المشوار</h2>
              <p className="text-emerald-100/80 mb-6">لم يحالفك الحظ في {STAGE_NAMES[matchState.stage]}</p>
              
              <div className="bg-emerald-950/50 rounded-2xl p-6 mb-8 border border-red-900/30">
                <div className="text-sm text-emerald-400 mb-1">النتيجة</div>
                <div className="text-4xl font-bold text-white">{matchState.score} <span className="text-xl text-emerald-500">/ {QUESTIONS_PER_MATCH}</span></div>
                <div className="text-sm text-red-400 mt-2">تحتاج إلى {PASSING_SCORE} إجابات صحيحة للتأهل</div>
              </div>

              <button 
                onClick={() => setGameState(GameState.MENU)}
                className="w-full py-4 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl font-bold text-lg transition-all"
              >
                العودة للرئيسية
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderGameOver = () => renderMatchResult(); // Handled within match result

  const renderTournamentWon = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-b from-amber-900 to-emerald-950 text-amber-50">
      <div className="bg-black/20 backdrop-blur-sm p-8 md:p-12 rounded-3xl max-w-lg w-full text-center border border-amber-500/30">
        <div className="relative w-32 h-32 mx-auto mb-8">
          <div className="absolute inset-0 bg-amber-500 blur-2xl opacity-20 rounded-full animate-pulse"></div>
          <Trophy className="w-full h-full text-amber-400 relative z-10 drop-shadow-[0_0_15px_rgba(251,191,36,0.5)]" />
        </div>
        
        <h1 className="text-4xl md:text-5xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-500">
          بطلة الدوري!
        </h1>
        <p className="text-amber-100/80 text-lg mb-8 leading-relaxed">
          تهانينا! لقد أثبتِّ جدارتك كأم واعية ومتميزة في التربية الإيجابية. 
          أنتِ تصنعين مستقبلاً مشرقاً لأبنائك.
        </p>

        <button 
          onClick={() => setGameState(GameState.MENU)}
          className="px-8 py-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-emerald-950 rounded-full font-bold text-lg transition-all shadow-xl hover:shadow-amber-500/20 hover:-translate-y-1"
        >
          العب بطولة جديدة
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen font-sans" dir="rtl">
      {gameState === GameState.MENU && renderMenu()}
      {gameState === GameState.REGISTRATION && renderRegistration()}
      {gameState === GameState.PLAYING && renderPlaying()}
      {gameState === GameState.MATCH_RESULT && renderMatchResult()}
      {gameState === GameState.GAME_OVER && renderGameOver()}
      {gameState === GameState.TOURNAMENT_WON && renderTournamentWon()}
    </div>
  );
}
