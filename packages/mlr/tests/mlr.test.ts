import { describe, expect, it } from "vitest";
import vectors from "../spec/test-vectors.json" with { type: "json" };
import { MlrError, decode, encode, spec, suggest, validate } from "../src/index.js";

const suggestUnicodes = (input: string): string[] =>
  suggest(input).map((s) => s.unicode);

const decodeError = (mlr: string): MlrError => {
  try {
    decode(mlr);
  } catch (error) {
    expect(error).toBeInstanceOf(MlrError);
    return error as MlrError;
  }
  throw new Error(`decode(${JSON.stringify(mlr)}) did not throw`);
};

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

    it("has no duplicate explicit consonant keys for one character", () => {
      const chars = Object.values(spec.consonants.explicit);
      expect(new Set(chars).size).toBe(chars.length);
    });
  });

  describe("2. Decoder errors", () => {
    it.each(vectors.decodeErrors)(
      "decode throws MlrError at index $index for $mlr ($description)",
      ({ mlr, index }) => {
        expect(decodeError(mlr).index).toBe(index);
      },
    );

    it("a consonant needs a vowel letter unless a stack or asat key follows", () => {
      for (const key of ["k", "kh", "hm", "sh", "ky"]) {
        expect(() => decode(key), key).toThrow(MlrError);
      }
      expect(decode("kf")).toBe("က်");
      expect(decode("kx" + "ka")).toBe("က္က");
      expect(decode("ngx" + "ga")).toBe("င်္ဂ");
    });

    it("does not backtrack: a vowel-initial syllable after a or aa needs a separator", () => {
      expect(decodeError("kaaung").index).toBe(3);
      expect(decodeError("kai").index).toBe(2);
      expect(decode("ka-aung")).toBe("ကအောင်");
      expect(decode("ka aung")).toBe("က အောင်");
      // After i, u, e and o no separator is needed.
      expect(decode("kiaung")).toBe("ကိအောင်");
      expect(decode("koaung")).toBe("ကိုအောင်");
    });
  });

  describe("3. Reading rule: a consonant followed by a vowel letter starts a syllable", () => {
    it("reads kana as ka + na, kan as a rhyme and kanaung as ka + naung", () => {
      expect(decode("kana")).toBe("ကန");
      expect(decode("kan")).toBe("ကန်");
      expect(decode("kanaung")).toBe("ကနောင်");
      expect(decode("kan-aung")).toBe("ကန်အောင်");
    });

    it("reads consonant keys longest first, as units", () => {
      expect(decode("kha")).toBe("ခ");
      expect(decode("kanga")).toBe("ကင");
      expect(decode("kanya")).toBe("ကည");
      expect(decode("matha")).toBe("မသ");
      expect(decode("ketha")).toBe("ကေသ");
    });

    it("the separator keeps a final consonant apart from the next start", () => {
      expect(decode("kan-ga")).toBe("ကန်ဂ");
      expect(decode("mat-ha")).toBe("မတ်ဟ");
      expect(decode("kan-ya")).toBe("ကန်ယ");
      expect(decode("ket-ha")).toBe("ကက်ဟ");
      expect(encode("ကန်ဂ")).toBe("kan-ga");
    });

    it("a final consonant before a stack or asat key is a bare consonant", () => {
      expect(decode("manxtale:")).toBe("မန္တလေး");
      expect(decode("mangxgalaa")).toBe("မင်္ဂလာ");
    });

    it("a space or a separator ends the word, so no separator is needed after a space", () => {
      expect(encode("ကန် အောင်")).toBe("kan aung");
      expect(encode("က အ")).toBe("ka a");
      expect(encode("ကန်အောင်")).toBe("kan-aung");
    });
  });

  describe("4. Vowels, Rhymes & Tones", () => {
    it("a is short (creaky), aa is plain, aa: is high", () => {
      expect(decode("ka")).toBe("က");
      expect(decode("kaa")).toBe("ကာ");
      expect(decode("kaa:")).toBe("ကား");
      expect(decode("aa")).toBe("အာ");
      expect(decode("a")).toBe("အ");
    });

    it("i and u double for the plain tone, e does not", () => {
      expect(decode("ki")).toBe("ကိ");
      expect(decode("kii")).toBe("ကီ");
      expect(decode("kii:")).toBe("ကီး");
      expect(decode("ku")).toBe("ကု");
      expect(decode("kuu")).toBe("ကူ");
      expect(decode("kuu:")).toBe("ကူး");
      expect(decode("ke.")).toBe("ကေ့");
      expect(decode("ke")).toBe("ကေ");
      expect(decode("ke:")).toBe("ကေး");
    });

    it("ae, aw, an/am/aM, o/oy", () => {
      expect(decode("kae")).toBe("ကယ်");
      expect(decode("kae.")).toBe("ကဲ့");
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

    it("a final w or y that a vowel letter follows starts the next syllable", () => {
      expect(decode("kawa")).toBe("ကဝ");
      expect(decode("kaya")).toBe("ကယ");
      expect(decode("kaw-a")).toBe("ကော်အ");
      expect(encode("ကော်အ")).toBe("kaw-a");
    });

    it("explicit decode rejects the short-vowel tone spellings", () => {
      expect(decodeError("ka:").index).toBe(2);
      expect(decodeError("ka.").index).toBe(2);
      expect(decodeError("ku.").index).toBe(2);
    });
  });

  describe("5. Medials & Canonical Reordering", () => {
    it("single and compound medials, each with a vowel letter", () => {
      expect(decode("kya")).toBe("ကျ");
      expect(decode("kra")).toBe("ကြ");
      expect(decode("kwa")).toBe("ကွ");
      expect(decode("hma")).toBe("မှ");
      expect(decode("hna")).toBe("နှ");
      expect(decode("hla")).toBe("လှ");
      expect(decode("kywa")).toBe("ကျွ");
      expect(decode("hmya")).toBe("မျှ");
      expect(decode("hmwa")).toBe("မွှ");
      expect(decode("shwa")).toBe("ရွှ");
      expect(decode("hmrwa")).toBe("မြွှ");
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
      expect(decode(`${onset}aa`)).toBe(aa);
      expect(decode(`${onset}aung`)).toBe(aung);
      expect(decode(`${onset}auk`)).toBe(auk);
      expect(encode(aa)).toBe(`${onset}aa`);
      expect(encode(aung)).toBe(`${onset}aung`);
      expect(encode(auk)).toBe(`${onset}auk`);
    });

    it("blocks tall ါ/ေါ when a medial is present", () => {
      expect(decode("pyaa")).toBe("ပျာ");
      expect(decode("praa")).toBe("ပြာ");
      expect(decode("pwaa")).toBe("ပွာ");
      expect(decode("hngaa")).toBe("ငှာ");
      expect(decode("pyaung")).toBe("ပျောင်");
      expect(decode("pyauk")).toBe("ပျောက်");
    });
  });

  describe("8. Literal text escape {...}", () => {
    it.each(vectors.literalDecode)("decodes $mlr ($description)", ({ mlr, unicode }) => {
      expect(decode(mlr)).toBe(unicode);
    });

    it("never escapes text MLR cannot misread", () => {
      expect(encode("ဓမ္မ စာ")).toBe("dhamxma saa");
      expect(encode("ဓမ္မ'စာ")).toBe("dhamxma'saa");
      expect(encode("ဓမ္မ;စာ")).toBe("dhamxma;saa");
      expect(encode("ဓမ္မ - စာ")).toBe("dhamxma{ - }saa");
    });

    it("escapes the IME-only keys too, so a literal run is never read as MLR", () => {
      expect(encode("k\\")).toBe("{k\\}");
      expect(encode("x+y")).toBe("{x+y}");
      expect(encode("+")).toBe("{+}");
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
      expect(encode("ကၵ", { strict: false })).toBe("kaၵ");
    });

    it("အ followed by a medial, stack or asat has no MLR form", () => {
      expect(() => encode("အျ")).toThrow(MlrError);
      expect(() => encode("အ်")).toThrow(MlrError);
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
      const consonants = [
        ...Array.from({ length: 33 }, (_, i) => String.fromCodePoint(0x1000 + i)),
        "အ",
      ];
      const medials = ["", "", "", "ျ", "ြ", "ွ", "ှ", "ျွ", "ြွ", "ွှ"];
      const rhymes = ["", "", "ာ", "ိ", "ီ", "ု", "ူ", "ေ", "ော", "ဲ", "ံ", "ိုး", "ိုက်", "ောင်", "န်", "မ်", "တ်", "ပ်", "က်", "င်", "ဉ်", "စ်", "ည်", "ိုင်", "ုတ်", "ိမ်", "ယ်"];
      const tones = ["", "", "့", "း"];
      let encoded = 0;
      for (let i = 0; i < 5000; i += 1) {
        const text = Array.from({ length: 1 + Math.floor(next() * 4) }, () => {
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
    it("explicit decode does not accept IME-only consonant, asat, stack, tone or vowel spellings", () => {
      // Not consonant keys: the letters pass through.
      expect(decode("c")).toBe("c");
      expect(decode("v")).toBe("v");
      expect(decode("j")).toBe("j");
      // `ar`, `A`, `\`, `+` and the doubled consonant mean nothing to decode.
      expect(() => decode("kar")).toThrow(MlrError);
      expect(decode("A")).toBe("A");
      expect(() => decode("k\\")).toThrow(MlrError);
      expect(() => decode("mma")).toThrow(MlrError);
    });

    it("suggest still accepts every IME-only spelling", () => {
      expect(suggestUnicodes("ca")).toEqual(["စ"]);
      expect(suggestUnicodes("NYa")).toEqual(["ဉ"]);
      expect(suggestUnicodes("kf")).toEqual(["က်"]);
      expect(suggestUnicodes("kak")).toContain("ကက်");
      expect(suggestUnicodes("kwat")).toContain("ကွတ်");
      expect(suggestUnicodes("k\\")).toEqual(["က်"]);
      expect(suggestUnicodes("mx" + "ma")).toEqual(["မ္မ"]);
      expect(suggestUnicodes("m+" + "ma")).toEqual(["မ္မ"]);
      expect(suggestUnicodes("ng+" + "ga")[0]).toBe("င်္ဂ");
    });

    it("special words have IME-only spellings that explicit decode ignores", () => {
      const safeDecode = (key: string): string => {
        try {
          return decode(key);
        } catch {
          return "";
        }
      };
      for (const [key, [ch]] of Object.entries(spec.rhymes.fuzzySpecialWords)) {
        expect(suggestUnicodes(key), key).toContain(ch);
        if (!(key in spec.rhymes.specialWords)) expect(safeDecode(key), key).not.toBe(ch);
      }
      expect(suggest("ywe.").map((x) => x.unicode)).toEqual(["၍"]);
    });

    it("a bare consonant has no suggestion: it needs a vowel letter", () => {
      expect(suggest("k")).toEqual([]);
      expect(suggest("hm")).toEqual([]);
    });

    it("returns canonical MLR alongside every Unicode suggestion", () => {
      const results = suggest("kat");
      expect(results).toEqual([
        { mlr: "kat", unicode: "ကတ်" },
        { mlr: "kap", unicode: "ကပ်" },
      ]);
      for (const item of results) {
        expect(decode(item.mlr!)).toBe(item.unicode);
      }
    });
  });

  describe("12. IME suggestions and aliases", () => {
    it.each(vectors.imeAliases)(
      'suggests $expected for "$input" ($description)',
      ({ input, expected }) => {
        expect(suggestUnicodes(input)).toEqual(expect.arrayContaining(expected));
      },
    );

    it.each(vectors.fuzzySuggestions)(
      'suggests $expected for "$input"',
      ({ input, expected }) => {
        expect(suggestUnicodes(input)).toEqual(expect.arrayContaining(expected));
      },
    );

    it("a stack written as a doubled consonant is offered before the dham + ma reading", () => {
      expect(suggestUnicodes("dhamma")).toEqual(["ဓမ္မ", "ဓမ်မ"]);
      expect(suggestUnicodes("kann")).toEqual([]);
    });

    it("reads bh as ဗ first, and as the Pāḷi ဘ first after a stack key", () => {
      expect(suggestUnicodes("bhaa")).toEqual(["ဗာ", "ဘာ"]);
      expect(suggestUnicodes("dxbhaa")[0]).toBe("ဒ္ဘာ");
      expect(suggestUnicodes("dxbhaa")).toContain("ဒ္ဗာ");
    });
  });

  describe("13. ယှ and ဟျ", () => {
    it("hy is ယှ and hY is ဟျ", () => {
      expect(decode("hya")).toBe("ယှ");
      expect(decode("hYa")).toBe("ဟျ");
      expect(encode("ယှ")).toBe("hya");
      expect(encode("ဟျ")).toBe("hYa");
      expect(encode("ယှဉ်")).toBe("hyiny");
    });

    it("hyw stays ဟျွ and the longest key wins", () => {
      expect(decode("hywa")).toBe("ဟျွ");
      expect(encode("ဟျွ")).toBe("hywa");
      expect(decode("hywan")).toBe("ဟျွန်");
      expect(decode("hYawa")).toBe("ဟျဝ");
    });

    it("other ha combinations are unchanged", () => {
      expect(decode("hra")).toBe("ဟြ");
      expect(decode("hma")).toBe("မှ");
      expect(decode("hla")).toBe("လှ");
    });

    it("the IME suggests both ယှ and ဟျ for hya", () => {
      expect(suggest("hya").map((x) => x.unicode)).toEqual(["ယှ", "ဟျ"]);
      expect(suggest("hya").map((x) => x.mlr)).toEqual(["hya", "hYa"]);
      expect(suggest("hYaa").map((x) => x.unicode)).toEqual(["ဟျာ"]);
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
      const decomposed = "café"; // e + combining acute, not NFC
      expect(decode(encode(decomposed))).toBe(decomposed);
      expect(decode(encode(`${decomposed} စာ`))).toBe(`${decomposed} စာ`);
      expect(encode("Å")).toBe("Å"); // Angstrom sign stays itself
    });

    it("still normalizes Myanmar text", () => {
      // ဥ + ီ composes to ဦ in NFC
      expect(encode("ဦ")).toBe(encode("ဦ"));
    });
  });

  describe("16. ဟွ", () => {
    it("hW is ဟွ and hw stays ဝှ", () => {
      expect(encode("ဟွ")).toBe("hWa");
      expect(decode("hWa")).toBe("ဟွ");
      expect(decode("hwa")).toBe("ဝှ");
    });

    it("ဟွ with a rhyme uses hW, not the w rhymes", () => {
      for (const text of ["ဟွန်", "ဟွမ်", "ဟွာ", "ဟွဲ"]) {
        expect(encode(text), text).toMatch(/^hW/);
        expect(decode(encode(text)), text).toBe(text);
      }
      expect(decode("hwan")).toBe("ဝှန်");
      expect(encode("ကွန်")).toBe("kwun");
    });

    it("the IME suggests both ဝှ and ဟွ for hwa", () => {
      expect(suggest("hwa").map((x) => x.unicode)).toEqual(["ဝှ", "ဟွ"]);
    });
  });

  describe("17. အ and the independent vowels", () => {
    it("no consonant means အ, and a space or - starts a new word", () => {
      expect(decode("aung")).toBe("အောင်");
      expect(decode("ka aung")).toBe("က အောင်");
      expect(decode("a-a")).toBe("အအ");
    });

    it("independent vowels start with an uppercase letter", () => {
      expect(decode("U")).toBe("ဦ");
      expect(decode("U:")).toBe("ဦး");
      expect(decode("U.")).toBe("ဥ");
      expect(decode("E")).toBe("ဧ");
      expect(decode("E.")).toBe("၏");
      expect(decode("Aw")).toBe("ဪ");
      expect(decode("Aw:")).toBe("ဩ");
      expect(decode("u")).toBe("အု");
      expect(decode("e")).toBe("အေ");
    });

    it("အ followed by ဝ is awa, not Aw", () => {
      expect(encode("အဝ")).toBe("awa");
      expect(decode("awa")).toBe("အဝ");
      expect(encode("ဪ")).toBe("Aw");
    });
  });

  describe("18. Performance", () => {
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

describe("Syllable structure check (validate)", () => {
  it.each(vectors.validate.valid)("accepts $unicode ($description)", ({ unicode }) => {
    expect(validate(unicode)).toEqual([]);
  });

  it.each(vectors.validate.invalid)(
    "reports $unicode ($description)",
    ({ unicode, issues }) => {
      const found = validate(unicode).map(({ index, length, code }) => ({ index, length, code }));
      expect(found).toEqual(issues);
    },
  );

  it("accepts every canonical round-trip vector", () => {
    for (const { unicode } of vectors.roundTrip) {
      expect(validate(unicode), unicode).toEqual([]);
    }
  });

  it("names the problem text and gives a message", () => {
    const [issue] = validate("ကိုိ");
    expect("ကိုိ".slice(issue.index, issue.index + issue.length)).toBe("ိ");
    expect(issue.message).toContain("U+102D");
  });

  it("agrees with encode: text encode rejects as non-canonical is reported", () => {
    for (const text of ["ဒာ", "ကေ်", "ျမန်မာ"]) {
      expect(() => encode(text), text).toThrow(MlrError);
      expect(validate(text).length, text).toBeGreaterThan(0);
    }
  });
});
