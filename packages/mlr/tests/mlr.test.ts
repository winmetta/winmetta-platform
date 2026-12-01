import { describe, expect, it } from "vitest";
import vectors from "../spec/test-vectors.json" with { type: "json" };
import { MlrError, decode, encode, spec, suggest } from "../src/index.js";

const suggestUnicodes = (input: string): string[] =>
  suggest(input).map((s) => s.unicode);

describe("MLR Spec Conformance", () => {
  describe("1. Lossless Round-Trip Codec (encode / decode)", () => {
    it.each(vectors.roundTrip)(
      "round-trips $unicode <-> $mlr ($description)",
      ({ mlr, unicode }) => {
        expect(decode(mlr)).toBe(unicode);
        expect(encode(unicode)).toBe(mlr);
        expect(decode(encode(unicode))).toBe(unicode);
      },
    );

    it("preserves spaces, Myanmar punctuation, and mixed text", () => {
      const sentence = "မင်္ဂလာပါ။ ဓမ္မ စာပေ ၁၂၃။";
      const encoded = encode(sentence);
      expect(decode(encoded)).toBe(sentence);
    });
  });

  describe("2. Explicit 1-to-1 Consonants (All 33 + ဉ)", () => {
    it.each(vectors.explicitConsonants)(
      'decodes explicit key "%s" to "%s"',
      (key, expected) => {
        expect(decode(key)).toBe(expected);
      },
    );
  });

  describe("3. Fuzzy IME Suggestions (suggest)", () => {
    it.each(vectors.fuzzySuggestions)(
      'suggests $expected for "$input"',
      ({ input, expected }) => {
        expect(suggestUnicodes(input)).toEqual(expect.arrayContaining(expected));
      },
    );

    it("returns canonical MLR alongside every Unicode suggestion", () => {
      const results = suggest("kat");
      expect(results).toEqual([
        { mlr: "kat", unicode: "ကတ်" },
        { mlr: "kap", unicode: "ကပ်" },
      ]);
      for (const item of results) {
        expect(decode(item.mlr)).toBe(item.unicode);
      }
    });
  });

  describe("4. Vowels, Rhymes & Tones", () => {
    it("inherent a, low -ာ, high -ား (explicit uses `:` only)", () => {
      expect(decode("k")).toBe("က");
      expect(decode("ka")).toBe("ကာ");
      expect(decode("ka:")).toBe("ကား");
      // `;` and `aa` are IME-only spellings; explicit decode does not accept them.
      expect(decode("ka;")).toBe("ကာ;");
      expect(decode("kaa")).toBe("ကာအာ");
      expect(suggestUnicodes("ka;")).toContain("ကား");
      expect(suggestUnicodes("kaa")).toContain("ကား");
      expect(decode("a.")).toBe("အ");
      expect(decode("a")).toBe("အာ");
      expect(decode("a:")).toBe("အား");
    });

    it("i, u, e, independent ဥ/ဦ/ဦး/ဧ, and ၍", () => {
      expect(decode("ki.")).toBe("ကိ");
      expect(decode("ki")).toBe("ကီ");
      expect(decode("ki:")).toBe("ကီး");
      expect(decode("ku.")).toBe("ကု");
      expect(decode("ku")).toBe("ကူ");
      expect(decode("ku:")).toBe("ကူး");
      expect(decode("ke.")).toBe("ကေ့");
      expect(decode("ke")).toBe("ကေ");
      expect(decode("kay")).toBe("ကာယ");
      expect(suggestUnicodes("kay")).toContain("ကေ");
      expect(decode("ke:")).toBe("ကေး");
      expect(decode("ywe.")).toBe("၍");
    });

    it("ae, aw, an/am/aM, o/oy", () => {
      expect(suggestUnicodes("kae.")).toEqual(expect.arrayContaining(["ကဲ့", "ကယ့်"]));
      expect(decode("kae")).toBe("ကယ်");
      expect(decode("kae:")).toBe("ကဲ");
      expect(decode("kaw.")).toBe("ကော့");
      expect(decode("kaw")).toBe("ကော်");
      expect(decode("kaw:")).toBe("ကော");
      expect(decode("kam")).toBe("ကမ်");
      expect(decode("kaM")).toBe("ကံ");
      expect(decode("kaM.")).toBe("ကံ့");
      expect(decode("kaM:")).toBe("ကံး");
      expect(decode("ko.")).toBe("ကို့");
      expect(decode("ko")).toBe("ကို");
      expect(decode("ko:")).toBe("ကိုး");
      expect(decode("koy")).toBe("ကိုယ်");
    });
  });

  describe("5. Medials & Canonical Reordering", () => {
    it("single and compound medials", () => {
      expect(decode("ky")).toBe("ကျ");
      expect(decode("kr")).toBe("ကြ");
      expect(decode("kw")).toBe("ကွ");
      expect(decode("hm")).toBe("မှ");
      expect(decode("hn")).toBe("နှ");
      expect(decode("hl")).toBe("လှ");
      expect(decode("kyw")).toBe("ကျွ");
      expect(decode("hmy")).toBe("မျှ");
      expect(decode("hmw")).toBe("မွှ");
      expect(decode("shw")).toBe("ရွှ");
      expect(decode("hmrw")).toBe("မြွှ");
    });
  });

  describe("6. Nasal & Stopped Finals", () => {
    it("nasal finals with explicit disambiguation", () => {
      expect(decode("king")).toBe("ကင်");
      expect(decode("kiny")).toBe("ကဉ်");
      expect(decode("kaung:")).toBe("ကောင်း");
      expect(decode("kaing.")).toBe("ကိုင့်");
      expect(decode("keim")).toBe("ကိမ်");
      expect(decode("koM")).toBe("ကုံ");
      expect(decode("kun")).toBe("ကုန်");
      expect(decode("kwun")).toBe("ကွန်");
      expect(decode("kwum")).toBe("ကွမ်");
    });

    it("stopped / glottal finals", () => {
      expect(decode("ket")).toBe("ကက်");
      expect(decode("kauk")).toBe("ကောက်");
      expect(decode("kaik")).toBe("ကိုက်");
      expect(decode("kit")).toBe("ကစ်");
      expect(decode("kat")).toBe("ကတ်");
      expect(decode("kap")).toBe("ကပ်");
      expect(decode("kwup")).toBe("ကွပ်");
      expect(decode("keip")).toBe("ကိပ်");
      expect(decode("kok")).toBe("ကုတ်");
      expect(decode("kop")).toBe("ကုပ်");
    });
  });

  describe("7. Tall-AA (ါ / ေါ) Normalization Rules", () => {
    it.each([
      ["kh", "ခါ", "ခေါင်", "ခေါက်"],
      ["g", "ဂါ", "ဂေါင်", "ဂေါက်"],
      ["ng", "ငါ", "ငေါင်", "ငေါက်"],
      ["d", "ဒါ", "ဒေါင်", "ဒေါက်"],
      ["p", "ပါ", "ပေါင်", "ပေါက်"],
      ["w", "ဝါ", "ဝေါင်", "ဝေါက်"],
    ])("applies tall ါ/ေါ to %s without medials", (onset, aa, aung, auk) => {
      expect(decode(`${onset}a`)).toBe(aa);
      expect(decode(`${onset}aung`)).toBe(aung);
      expect(decode(`${onset}auk`)).toBe(auk);
      expect(encode(aa)).toBe(`${onset}a`);
      expect(encode(aung)).toBe(`${onset}aung`);
      expect(encode(auk)).toBe(`${onset}auk`);
    });

    it("blocks tall ါ/ေါ when a medial is present", () => {
      expect(decode("pya")).toBe("ပျာ");
      expect(decode("pra")).toBe("ပြာ");
      expect(decode("pwa")).toBe("ပွာ");
      expect(decode("hnga")).toBe("ငှာ");
      expect(decode("pyaung")).toBe("ပျောင်");
      expect(decode("pyauk")).toBe("ပျောက်");
    });
  });

  describe("8. Literal text escape {...}", () => {
    it.each(vectors.literalDecode)("decodes $mlr ($description)", ({ mlr, unicode }) => {
      expect(decode(mlr)).toBe(unicode);
    });

    it.each(vectors.decodeErrors)(
      "decode throws MlrError at index $index for $mlr ($description)",
      ({ mlr, index }) => {
        expect(() => decode(mlr)).toThrow(MlrError);
        try {
          decode(mlr);
        } catch (error) {
          expect((error as MlrError).index).toBe(index);
        }
      },
    );

    it("never escapes text MLR cannot misread", () => {
      expect(encode("ဓမ္မ စာ")).toBe("dhm+m sa");
      expect(encode("ဓမ္မ'စာ")).toBe("dhm+m'sa");
      expect(encode("ဓမ္မ;စာ")).toBe("dhm+m;sa");
      expect(encode("ဓမ္မ - စာ")).toBe("dhm+m{ - }sa");
    });
  });

  describe("9. Strict encode and scope", () => {
    it.each(vectors.strictEncodeErrors)(
      "encode throws MlrError at index $index for $unicode ($description)",
      ({ unicode, index }) => {
        expect(() => encode(unicode)).toThrow(MlrError);
        try {
          encode(unicode);
        } catch (error) {
          expect((error as MlrError).index).toBe(index);
        }
      },
    );

    it("strict: false passes unsupported Myanmar-block characters through", () => {
      expect(encode("ၵ", { strict: false })).toBe("ၵ");
      expect(encode("ကၵ", { strict: false })).toBe("kၵ");
    });

    it("every Burmese/Pāḷi codepoint U+1000–U+104F either encodes to pure ASCII or throws", () => {
      const supported: string[] = [];
      for (let cp = 0x1000; cp <= 0x104f; cp += 1) {
        const ch = String.fromCodePoint(cp);
        let mlr: string;
        try {
          mlr = encode(ch);
        } catch (error) {
          expect(error).toBeInstanceOf(MlrError);
          continue;
        }
        expect(mlr).toMatch(/^[\x00-\x7f]+$/);
        expect(decode(mlr)).toBe(ch);
        supported.push(ch);
      }
      // Letters, independent vowels, signs, digits and punctuation must all be covered.
      for (const ch of "ကဠအဣဤဥဦဧဩဪဿ၀၉၊။၌၍၏") {
        expect(supported).toContain(ch);
      }
    });
  });

  describe("10. Property: decode(encode(x)) === x", () => {
    // Small deterministic PRNG so failures reproduce.
    const rng = (seed: number) => () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const pick = <T,>(next: () => number, items: T[]): T => items[Math.floor(next() * items.length)];

    it("holds for random mixed Myanmar, Latin, digit and punctuation text", () => {
      const next = rng(20261129);
      const pieces = [
        "a", "Z", " ", "'", "\\", "+", ".", ":", ";", "{", "}", ",", "|", "0", "9", "é", "-", "(",
        "k", "ka", "ဓမ္မ", "မင်္ဂလာပါ", "၁၂", "။", "၊", "ကြည့်", "ဿ", "ဣ", "၌", "၏", "ကာ", "အ",
      ];
      for (let i = 0; i < 3000; i += 1) {
        const text = Array.from({ length: 1 + Math.floor(next() * 8) }, () => pick(next, pieces)).join("");
        expect(decode(encode(text)), JSON.stringify(text)).toBe(text);
      }
    });

    it("holds, or encode throws, for random canonical syllables, with pure ASCII output", () => {
      const next = rng(1109);
      const tall = new Set(["ခ", "ဂ", "င", "ဒ", "ပ", "ဝ"]);
      const consonants = Array.from({ length: 33 }, (_, i) => String.fromCodePoint(0x1000 + i));
      const medials = ["", "", "", "ျ", "ြ", "ွ", "ှ", "ျွ", "ြွ", "ွှ"];
      const rhymes = ["", "", "ာ", "ိ", "ီ", "ု", "ူ", "ေ", "ော", "ဲ", "ံ", "ိုး", "ိုက်", "ောင်", "န်", "မ်", "တ်", "ပ်", "က်", "င်", "ဉ်", "စ်", "ည်", "ိုင်", "ုတ်", "ိမ်"];
      const tones = ["", "", "့", "း"];
      let encoded = 0;
      for (let i = 0; i < 5000; i += 1) {
        const text = Array.from({ length: 1 + Math.floor(next() * 3) }, () => {
          const c = pick(next, consonants);
          const m = pick(next, medials);
          let r = pick(next, rhymes);
          const isTall = tall.has(c) && !m;
          r = isTall ? r.replace("ော", "ေါ").replace("ာ", "ါ") : r;
          return c + m + r + pick(next, tones);
        })
          .join("")
          .normalize("NFC");
        let mlr: string;
        try {
          mlr = encode(text);
        } catch (error) {
          expect(error).toBeInstanceOf(MlrError);
          continue;
        }
        encoded += 1;
        expect(mlr).toMatch(/^[\x00-\x7f]*$/);
        expect(decode(mlr), text).toBe(text);
      }
      expect(encoded).toBeGreaterThan(500);
    });
  });

  describe("11. Explicit MLR has one spelling per character; aliases are IME-only", () => {
    it("explicit decode does not accept IME-only consonant, asat, tone or rhyme spellings", () => {
      expect(decode("c")).toBe("c");
      expect(decode("NYa")).toBe("ဏYအာ");
      expect(decode("kf")).toBe("ကf");
      expect(decode("kak")).toBe("ကာက");
    });

    it("suggest still accepts every IME-only spelling", () => {
      expect(suggestUnicodes("c")).toEqual(["စ"]);
      expect(suggestUnicodes("NY")).toEqual(["ဉ"]);
      expect(suggestUnicodes("kf")).toEqual(["က်"]);
      expect(suggestUnicodes("kak")).toContain("ကက်");
      expect(suggestUnicodes("kwat")).toContain("ကွတ်");
    });

    it("special words have IME-only spellings that explicit decode ignores", () => {
      for (const [key, [ch]] of Object.entries(spec.rhymes.fuzzySpecialWords)) {
        expect(suggestUnicodes(key), key).toContain(ch);
        if (!(key in spec.rhymes.specialWords)) expect(decode(key), key).not.toContain(ch);
      }
      expect(suggest("ywe.").map((x) => x.unicode)).toEqual(["၍"]);
    });

    it("has no duplicate explicit consonant keys for one character, except the carrier", () => {
      const seen = new Map<string, string>();
      for (const [key, ch] of Object.entries(spec.consonants.explicit)) {
        if (seen.has(ch)) expect([seen.get(ch), key].sort()).toEqual(["A", "a."]);
        seen.set(ch, key);
      }
    });
  });

  describe("13. ယှ and ဟျ", () => {
    it("hy is ယှ and hY is ဟျ", () => {
      expect(decode("hy")).toBe("ယှ");
      expect(decode("hY")).toBe("ဟျ");
      expect(encode("ယှ")).toBe("hy");
      expect(encode("ဟျ")).toBe("hY");
      expect(encode("ယှဉ်")).toBe("hyiny");
    });

    it("hyw stays ဟျွ and the longest key wins", () => {
      expect(decode("hyw")).toBe("ဟျွ");
      expect(encode("ဟျွ")).toBe("hyw");
      expect(decode("hywan")).toBe("ဟျွန်");
      expect(decode("hYw")).toBe("ဟျဝ");
    });

    it("other ha combinations are unchanged", () => {
      expect(decode("hr")).toBe("ဟြ");
      expect(decode("hm")).toBe("မှ");
      expect(decode("hl")).toBe("လှ");
    });

    it("the IME suggests both ယှ and ဟျ for hy", () => {
      expect(suggest("hy").map((x) => x.unicode)).toEqual(["ယှ", "ဟျ"]);
      expect(suggest("hy").map((x) => x.mlr)).toEqual(["hy", "hY"]);
      expect(suggest("hYa").map((x) => x.unicode)).toEqual(["ဟျာ"]);
    });
  });

  describe("14. ၎င်း", () => {
    it("၎င်း has its own key and a lone ၎ is rejected", () => {
      expect(encode("၎င်း")).toBe("Yin:");
      expect(decode("Yin:")).toBe("၎င်း");
      expect(encode("၎င်းတို့")).toBe("Yin:to.");
      expect(encode("ယင်း")).toBe("ying:");
      expect(() => encode("၎")).toThrow(MlrError);
    });

    it("round-trips inside running text", () => {
      for (const text of ["သူ ၎င်း။", "၎င်းကို", "၎င်းင်း", "သူ ၎င်း၊ ယင်း"]) {
        expect(decode(encode(text)), text).toBe(text);
      }
    });
  });

  describe("15. Only Myanmar text is normalized", () => {
    it("leaves non-Myanmar text as given", () => {
      const decomposed = "cafe\u0301"; // e + combining acute, not NFC
      expect(decode(encode(decomposed))).toBe(decomposed);
      expect(decode(encode(`${decomposed} စာ`))).toBe(`${decomposed} စာ`);
      expect(encode("\u212B")).toBe("\u212B"); // Angstrom sign stays itself
    });

    it("still normalizes Myanmar text", () => {
      // ဥ + ီ composes to ဦ in NFC
      expect(encode("\u1025\u102E")).toBe(encode("\u1026"));
    });
  });

  describe("16. ဟွ", () => {
    it("hW is ဟွ and hw stays ဝှ", () => {
      expect(encode("ဟွ")).toBe("hW");
      expect(decode("hW")).toBe("ဟွ");
      expect(decode("hw")).toBe("ဝှ");
    });

    it("ဟွ with a rhyme uses hW, not the w rhymes", () => {
      for (const text of ["ဟွန်", "ဟွမ်", "ဟွာ", "ဟွဲ"]) {
        expect(encode(text), text).toMatch(/^hW/);
        expect(decode(encode(text)), text).toBe(text);
      }
      expect(decode("hwan")).toBe("ဝှန်");
      expect(encode("ကွန်")).toBe("kwun");
    });

    it("the IME suggests both ဝှ and ဟွ for hw", () => {
      expect(suggest("hw").map((x) => x.unicode)).toEqual(["ဝှ", "ဟွ"]);
    });
  });

  describe("12. Performance", () => {
    it.each([
      ["with spaces", "မင်္ဂလာပါ ကျေးဇူးတင်ပါတယ် ဓမ္မ သတိပဋ္ဌာန် ဘုရားရှိခိုး ".repeat(600)],
      ["with no spaces or punctuation", "မင်္ဂလာပါကျေးဇူးတင်ပါတယ်ဓမ္မသတိပဋ္ဌာန်ဘုရားရှိခိုး".repeat(800)],
    ])("encodes long text in roughly linear time (%s)", (_name, text) => {
      const start = performance.now();
      const mlr = encode(text);
      expect(performance.now() - start).toBeLessThan(3000);
      expect(decode(mlr)).toBe(text);
    });
  });
});
