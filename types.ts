export enum GameState {
  MENU = 'MENU',
  REGISTRATION = 'REGISTRATION',
  PLAYING = 'PLAYING',
  MATCH_RESULT = 'MATCH_RESULT',
  GAME_OVER = 'GAME_OVER',
  TOURNAMENT_WON = 'TOURNAMENT_WON'
}

export enum TournamentStage {
  SEMI_FINAL = 0,
  FINAL = 1
}

export interface Question {
  id: number;
  text: string;
  options: string[];
  correctAnswerIndex: number;
}

export interface LifelineState {
  fiftyFifty: boolean;
  audiencePoll: boolean;
  secondChance: boolean;
}

export interface MatchState {
  stage: TournamentStage;
  questions: Question[];
  currentQuestionIndex: number;
  score: number;
}
