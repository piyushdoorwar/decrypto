// What players can send after a reveal (UI-24), with the words a screen reader says.
export const REACTION_NAMES = { '😂': 'Laughing', '👏': 'Clapping', '🤯': 'Mind blown', '🔥': 'On fire', '😭': 'Crying', '🤦': 'Facepalm' } as const;
export type Reaction = keyof typeof REACTION_NAMES;
export const REACTIONS = Object.keys(REACTION_NAMES) as Reaction[];
