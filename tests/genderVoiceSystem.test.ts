import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  AVATAR_CHARACTERS,
  GEMINI_VOICE_CATALOG,
  getCharacterVoicePreviewText,
  resolveCharacterVoice,
} from '../src/components/Avatar/characterRegistry';
import {
  resolveSpeechSynthesisLang,
  selectBestBrowserVoice,
  speechService,
} from '../src/services/speech';
import { DEFAULT_SETTINGS, storage } from '../src/services/storage';
import { buildChatSystemInstruction, prepareTtsRequest } from '../server';

const origWindow = (globalThis as any).window;
const origLocalStorage = (globalThis as any).localStorage;
const origRAF = (globalThis as any).requestAnimationFrame;
const origCAF = (globalThis as any).cancelAnimationFrame;

function makeVoice(name: string, lang: string, localService = true): SpeechSynthesisVoice {
  return {
    name,
    lang,
    localService,
    default: false,
    voiceURI: name,
  } as SpeechSynthesisVoice;
}

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
}

afterEach(() => {
  speechService.resetAudioContextForTests();
  (globalThis as any).window = origWindow;
  (globalThis as any).localStorage = origLocalStorage;
  (globalThis as any).requestAnimationFrame = origRAF;
  (globalThis as any).cancelAnimationFrame = origCAF;
});

describe('Gender-aware voice selection and character speaking styles', () => {
  it('defines explicit voice profiles for all 3 avatars with verified Gemini TTS voice IDs', () => {
    const validIds = new Set(GEMINI_VOICE_CATALOG.map((v) => v.id));
    assert.equal(AVATAR_CHARACTERS.length, 3);

    const byId = new Map(AVATAR_CHARACTERS.map((c) => [c.id, c]));
    assert.equal(byId.get('atmiya-original')?.voiceProfile.preference, 'feminine');
    assert.equal(byId.get('atmiya-b')?.voiceProfile.preference, 'feminine');
    assert.equal(byId.get('atmiya-c')?.voiceProfile.preference, 'masculine');

    for (const character of AVATAR_CHARACTERS) {
      const vp = character.voiceProfile;
      for (const lang of ['auto', 'en', 'hi', 'hinglish'] as const) {
        assert.ok(
          validIds.has(vp.geminiVoiceByLanguage[lang]),
          `${character.id} has verified voice for ${lang}`
        );
      }
      assert.ok(vp.fallbackGeminiVoices.length >= 2);
      for (const fb of vp.fallbackGeminiVoices) {
        assert.ok(validIds.has(fb), `${character.id} fallback ${fb} is verified`);
      }
      assert.ok(vp.speakingStylePrompt.trim().length > 20);
      assert.ok(getCharacterVoicePreviewText(character.id, 'hi').length > 0);
      assert.ok(getCharacterVoicePreviewText(character.id, 'hinglish').length > 0);
      assert.ok(getCharacterVoicePreviewText(character.id, 'en').length > 0);
    }
  });

  // Scenarios 1–3: Male avatar + Hindi, Hinglish, English
  for (const lang of ['hi', 'hinglish', 'en'] as const) {
    it(`Male avatar (atmiya-c) uses masculine voice & style for ${lang}`, () => {
      const resolved = resolveCharacterVoice({
        characterId: 'atmiya-c',
        language: lang,
        voiceSelectionMode: 'auto',
      });
      assert.equal(resolved.voicePreference, 'masculine');
      assert.equal(resolved.geminiVoice, 'Charon');
      assert.equal(resolved.isFallback, false);

      const sysPrompt = buildChatSystemInstruction({
        personality: 'calm',
        language: lang,
        characterId: 'atmiya-c',
      });
      assert.match(sysPrompt, /Masculine companion persona/i);
      assert.match(sysPrompt, /samajh raha hoon/i);

      const tts = prepareTtsRequest({
        text: 'Hello there, how can I help today?',
        characterId: 'atmiya-c',
        language: lang,
        voiceSelectionMode: 'auto',
      });
      assert.equal(tts.ok, true);
      if (tts.ok) {
        assert.equal(tts.chosenVoice, 'Charon');
        assert.equal(tts.voicePreference, 'masculine');
        assert.equal(tts.characterId, 'atmiya-c');
        assert.equal(tts.isFallback, false);
        assert.match(tts.safeStyle, /masculine/i);
      }
    });
  }

  // Scenarios 4–6: Female avatars + Hindi, Hinglish, English
  for (const { id, expectedVoice } of [
    { id: 'atmiya-original' as const, expectedVoice: 'Kore' },
    { id: 'atmiya-b' as const, expectedVoice: 'Zephyr' },
  ]) {
    for (const lang of ['hi', 'hinglish', 'en'] as const) {
      it(`Female avatar (${id}) uses feminine voice (${expectedVoice}) & style for ${lang}`, () => {
        const resolved = resolveCharacterVoice({
          characterId: id,
          language: lang,
          voiceSelectionMode: 'auto',
        });
        assert.equal(resolved.voicePreference, 'feminine');
        assert.equal(resolved.geminiVoice, expectedVoice);
        assert.equal(resolved.isFallback, false);

        const sysPrompt = buildChatSystemInstruction({
          personality: 'friendly',
          language: lang,
          characterId: id,
        });
        assert.match(sysPrompt, /Feminine companion persona/i);
        assert.match(sysPrompt, /samajh rahi hoon/i);

        const tts = prepareTtsRequest({
          text: 'Namaste, main sun rahi hoon.',
          characterId: id,
          language: lang,
          voiceSelectionMode: 'auto',
        });
        assert.equal(tts.ok, true);
        if (tts.ok) {
          assert.equal(tts.chosenVoice, expectedVoice);
          assert.equal(tts.voicePreference, 'feminine');
          assert.equal(tts.characterId, id);
          assert.equal(tts.isFallback, false);
          assert.match(tts.safeStyle, /feminine/i);
        }
      });
    }
  }

  // Scenario 7: Switching characters between consecutive responses
  it('switches resolved voice, style prompt, TTS request, and cache key immediately across consecutive turns', () => {
    const turn1 = resolveCharacterVoice({
      characterId: 'atmiya-original',
      language: 'hinglish',
      voiceSelectionMode: 'auto',
    });
    const turn2 = resolveCharacterVoice({
      characterId: 'atmiya-c',
      language: 'hinglish',
      voiceSelectionMode: 'auto',
    });
    const turn3 = resolveCharacterVoice({
      characterId: 'atmiya-b',
      language: 'hinglish',
      voiceSelectionMode: 'auto',
    });

    assert.equal(turn1.geminiVoice, 'Kore');
    assert.equal(turn2.geminiVoice, 'Charon');
    assert.equal(turn3.geminiVoice, 'Zephyr');

    assert.notEqual(turn1.cacheKeyPrefix, turn2.cacheKeyPrefix);
    assert.notEqual(turn2.cacheKeyPrefix, turn3.cacheKeyPrefix);
    assert.notEqual(turn1.cacheKeyPrefix, turn3.cacheKeyPrefix);

    const tts1 = prepareTtsRequest({ text: 'Same text', characterId: 'atmiya-original', language: 'en' });
    const tts2 = prepareTtsRequest({ text: 'Same text', characterId: 'atmiya-c', language: 'en' });
    assert.equal(tts1.ok && tts1.chosenVoice, 'Kore');
    assert.equal(tts2.ok && tts2.chosenVoice, 'Charon');
  });

  // Scenario 8: Switching characters while speech is playing stops active audio cleanly
  it('cancels ongoing playback immediately on stopSpeaking without firing stale completion callbacks', async () => {
    (globalThis as any).requestAnimationFrame = () => 1;
    (globalThis as any).cancelAnimationFrame = () => {};

    let sourceStopCount = 0;
    let fakeSourceRef: any = null;

    class FakeAudioContext {
      state: AudioContextState = 'running';
      currentTime = 0;
      sampleRate = 24000;
      destination = {};
      async resume() {
        this.state = 'running';
      }
      createAnalyser() {
        return {
          fftSize: 256,
          frequencyBinCount: 128,
          smoothingTimeConstant: 0.5,
          connect() {},
          disconnect() {},
          getByteFrequencyData() {},
          getByteTimeDomainData() {},
        };
      }
      createBufferSource() {
        const src: any = {
          buffer: null,
          onended: null as (() => void) | null,
          connect() {},
          disconnect() {},
          start() {},
          stop() {
            sourceStopCount += 1;
            // Simulate browser firing onended synchronously or right after stop()
            const cb = this.onended;
            if (cb) cb();
          },
        };
        fakeSourceRef = src;
        return src;
      }
      async decodeAudioData() {
        const samples = new Float32Array(2400);
        return {
          duration: 3,
          numberOfChannels: 1,
          sampleRate: 24000,
          length: samples.length,
          getChannelData: () => samples,
        } as unknown as AudioBuffer;
      }
    }

    (globalThis as any).window = { AudioContext: FakeAudioContext };

    let staleEndedCalled = false;
    const wavB64 = Buffer.alloc(64).toString('base64');

    const playPromise = speechService.playWavAudio(
      wavB64,
      () => {
        staleEndedCalled = true;
      },
      () => {}
    );

    // Let async decode/start attach the AudioBufferSourceNode
    await new Promise((r) => setTimeout(r, 15));
    assert.ok(fakeSourceRef, 'AudioBufferSourceNode should be active');
    assert.equal(speechService.getIsSpeaking(), true);

    // Simulate character switch interrupting active speech
    speechService.stopSpeaking();
    await playPromise;

    assert.equal(sourceStopCount, 1);
    assert.equal(speechService.getIsSpeaking(), false);
    assert.equal(staleEndedCalled, false);
  });

  // Scenario 9: Missing/unavailable preferred voice fallback & browser voice gender matching
  it('falls back to same-gender Gemini voice when preferred voice is unavailable', () => {
    const maleFallback = resolveCharacterVoice({
      characterId: 'atmiya-c',
      language: 'hi',
      voiceSelectionMode: 'auto',
      availableVoices: ['Kore', 'Zephyr', 'Puck'],
    });
    assert.equal(maleFallback.geminiVoice, 'Puck');
    assert.equal(maleFallback.voicePreference, 'masculine');
    assert.equal(maleFallback.isFallback, true);

    const femaleFallback = resolveCharacterVoice({
      characterId: 'atmiya-original',
      language: 'en',
      voiceSelectionMode: 'auto',
      availableVoices: ['Charon', 'Zephyr'],
    });
    assert.equal(femaleFallback.geminiVoice, 'Zephyr');
    assert.equal(femaleFallback.voicePreference, 'feminine');
    assert.equal(femaleFallback.isFallback, true);

    // Invalid manual voice ID must safely fall back to the active avatar's gender-matched default
    const invalidManual = prepareTtsRequest({
      text: 'Checking invalid voice handling.',
      characterId: 'atmiya-c',
      language: 'en',
      voiceSelectionMode: 'manual',
      voice: 'NonExistentVoice',
    });
    assert.equal(invalidManual.ok, true);
    if (invalidManual.ok) {
      assert.equal(invalidManual.chosenVoice, 'Charon');
      assert.equal(invalidManual.voicePreference, 'masculine');
      assert.equal(invalidManual.isFallback, true);
    }
  });

  it('selects language- and gender-matched browser SpeechSynthesis voices without substring false positives', () => {
    const voices = [
      makeVoice('Samantha', 'en-US'),
      makeVoice('Microsoft Neerja Online (Natural) - English (India)', 'en-IN'),
      makeVoice('Microsoft Prabhat Online (Natural) - English (India)', 'en-IN'),
      makeVoice('Google हिन्दी', 'hi-IN'),
      makeVoice('Microsoft Madhur Online (Natural) - Hindi (India)', 'hi-IN'),
      makeVoice('Microsoft Swara Online (Natural) - Hindi (India)', 'hi-IN'),
      makeVoice('Generic Female Voice', 'en-US'),
    ];

    assert.equal(resolveSpeechSynthesisLang('hi', 'नमस्ते'), 'hi-IN');
    assert.equal(resolveSpeechSynthesisLang('hinglish', 'Namaste dost'), 'en-IN');
    assert.equal(resolveSpeechSynthesisLang('en', 'Hello there'), 'en-IN');

    // Masculine Hindi must select Madhur (not Swara/Google हिन्दी)
    const maleHi = selectBestBrowserVoice(voices, 'hi-IN', {
      genderPreference: 'masculine',
      preferredVoiceNames: ['Prabhat', 'Madhur'],
    });
    assert.equal(maleHi.voice?.name, 'Microsoft Madhur Online (Natural) - Hindi (India)');
    assert.equal(maleHi.matchedGender, true);
    assert.equal(maleHi.matchedLanguage, true);

    // Feminine Hindi must select Swara (not Madhur)
    const femaleHi = selectBestBrowserVoice(voices, 'hi-IN', {
      genderPreference: 'feminine',
      preferredVoiceNames: ['Swara', 'Neerja'],
    });
    assert.equal(femaleHi.voice?.name, 'Microsoft Swara Online (Natural) - Hindi (India)');
    assert.equal(femaleHi.matchedGender, true);

    // "Samantha" contains "man" and "Female" contains "male" — masculine filter must NOT match them
    const onlyTrickyFemales = [
      makeVoice('Samantha', 'en-US'),
      makeVoice('Generic Female Voice', 'en-US'),
    ];
    const noFalsePositive = selectBestBrowserVoice(onlyTrickyFemales, 'en-IN', {
      genderPreference: 'masculine',
    });
    assert.equal(noFalsePositive.matchedGender, false);

    // Graceful empty-list degradation
    const empty = selectBestBrowserVoice([], 'hi-IN', { genderPreference: 'feminine' });
    assert.equal(empty.voice, null);
    assert.equal(empty.matchedGender, false);
    assert.equal(empty.matchedLanguage, false);
  });

  // Scenario 10: Manual override isolation, storage sanitization, and existing defaults preserved
  it('supports manual voice override without changing avatar and defaults voiceSelectionMode to auto', () => {
    (globalThis as any).localStorage = makeMemoryStorage();
    assert.equal(DEFAULT_SETTINGS.voiceSelectionMode, 'auto');

    // Invalid stored voiceSelectionMode sanitizes safely to 'auto'
    (globalThis as any).localStorage.setItem(
      'atmiya_settings_v1',
      JSON.stringify({
        ...DEFAULT_SETTINGS,
        voiceSelectionMode: 'unexpected-mode',
      })
    );
    const loaded = storage.getSettings();
    assert.equal(loaded.voiceSelectionMode, 'auto');

    // Manual override changes audio voice without changing characterId
    const override = resolveCharacterVoice({
      characterId: 'atmiya-c',
      language: 'en',
      voiceSelectionMode: 'manual',
      manualVoice: 'Puck',
    });
    assert.equal(override.characterId, 'atmiya-c');
    assert.equal(override.geminiVoice, 'Puck');
    assert.equal(override.voiceMode, 'manual');
    assert.equal(override.isFallback, false);

    // Cache key isolates manual override from auto voice for the same character & language
    const autoMale = resolveCharacterVoice({
      characterId: 'atmiya-c',
      language: 'en',
      voiceSelectionMode: 'auto',
    });
    assert.notEqual(override.cacheKeyPrefix, autoMale.cacheKeyPrefix);
  });
});
