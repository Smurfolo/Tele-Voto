// Names for the players a duel mentions, one of whom may have left the room since.
import type { AvatarId, PlayerId, PlayerSummary } from "@opg/protocol";

export function playerName(players: readonly PlayerSummary[], id: PlayerId, someone: string): string {
  return players.find((player) => player.id === id)?.name ?? someone;
}

export function playerAvatar(players: readonly PlayerSummary[], id: PlayerId): AvatarId | null {
  return players.find((player) => player.id === id)?.avatar ?? null;
}

export function playerNames(players: readonly PlayerSummary[], ids: readonly PlayerId[], someone: string): string {
  return ids.map((id) => playerName(players, id, someone)).join(", ");
}
