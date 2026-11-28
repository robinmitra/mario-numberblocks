export type PlayerKind = 'hero' | 'buddy';

export interface PlayerConfig {
  slot: number;
  deviceId: string;
  kind: PlayerKind;
}
