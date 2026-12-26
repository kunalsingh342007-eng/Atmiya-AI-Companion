import originalPortrait from '../../assets/images/char_atmiya_original_1798286003988.jpg';
import avatarBPortrait from '../../assets/images/char_atmiya_b_1798286003907.jpg';
import avatarCPortrait from '../../assets/images/char_atmiya_c_1798286005366.jpg';
import type { AvatarCharacterId } from './characterRegistry';

/**
 * Client-only portrait image map kept separate from characterRegistry.ts so Node/tsx
 * unit tests can import the registry without crashing on static .jpg imports.
 */
export const CHARACTER_PORTRAIT_URLS: Record<AvatarCharacterId, string> = {
  'atmiya-original': originalPortrait,
  'atmiya-b': avatarBPortrait,
  'atmiya-c': avatarCPortrait,
};

export function getCharacterPortraitUrl(id: AvatarCharacterId): string {
  return CHARACTER_PORTRAIT_URLS[id] || originalPortrait;
}
