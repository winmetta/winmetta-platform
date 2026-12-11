// The words of the English–Myanmar Dictionary page: one label name for each message key, so the page
// builds the island's labels from one list and a missing key fails the type check.
import type { MessageKey } from '../../i18n/messages';
import type { Verdict } from './store';

export const labelKeys = {
  intro: 'engDictIntro',
  notice: 'engDictNotice',
  learnMore: 'engDictLearnMore',
  fieldLabel: 'engDictFieldLabel',
  lookup: 'engDictLookup',
  clear: 'engDictClear',
  loading: 'engDictLoading',
  examples: 'engDictExamples',
  help: 'engDictHelp',
  sample: 'engDictSample',
  none: 'engDictNone',
  noneHelp: 'engDictNoneHelp',
  prefix: 'engDictPrefix',
  also: 'engDictAlso',
  noteLabel: 'engDictNoteLabel',
  sourceUnchecked: 'engDictSourceUnchecked',
  sourceChecked: 'engDictSourceChecked',
  noTranslation: 'engDictNoTranslation',
  share: 'engDictShare',
  shareLabel: 'engDictShareLabel',
  shared: 'engDictShared',
  error: 'engDictError',
  retry: 'engDictRetry',
  tooLong: 'engDictTooLong',
  browse: 'engDictBrowse',
  letterOther: 'engDictLetterOther',
  letterLabel: 'engDictLetterLabel',
  letterOtherLabel: 'engDictLetterOtherLabel',
  page: 'engDictPage',
  prev: 'engDictPrev',
  next: 'engDictNext',
  browseEmpty: 'engDictBrowseEmpty',
  browseNone: 'engDictBrowseNone',
  onlyUnrated: 'engDictOnlyUnrated',
  rate: 'engDictRate',
  rateQuestion: 'engDictRateQuestion',
  verdictGood: 'engDictVerdictGood',
  verdictFix: 'engDictVerdictFix',
  verdictUnsure: 'engDictVerdictUnsure',
  fixLabel: 'engDictFixLabel',
  fixHelp: 'engDictFixHelp',
  send: 'engDictSend',
  sending: 'engDictSending',
  cancel: 'engDictCancel',
  ratedAs: 'engDictRatedAs',
  edit: 'engDictEdit',
  sent: 'engDictSent',
  paused: 'engDictPaused',
  reviewRejected: 'engDictReviewRejected',
  reviewNetwork: 'engDictReviewNetwork',
  reviewChallenge: 'engDictReviewChallenge',
  textRequired: 'engDictTextRequired',
  textNotMyanmar: 'engDictTextNotMyanmar',
  textTooLong: 'engDictTextTooLong',
  textSame: 'engDictTextSame',
  promptTitle: 'engDictPromptTitle',
  promptBody: 'engDictPromptBody',
  promptCode: 'engDictPromptCode',
  promptYes: 'engDictPromptYes',
  promptNo: 'engDictPromptNo',
  promptLater: 'engDictPromptLater',
  aboutTitle: 'engDictAboutTitle',
  aboutClose: 'engDictAboutClose',
  aboutSources: 'engDictAboutSources',
  aboutLicence: 'engDictAboutLicence',
  aboutAttribution: 'engDictAboutAttribution',
  aboutChanges: 'engDictAboutChanges',
  aboutVersion: 'engDictAboutVersion',
  aboutLinkLicence: 'engDictAboutLinkLicence',
  aboutLinkWiktionary: 'engDictAboutLinkWiktionary',
  aboutLinkNgsl: 'engDictAboutLinkNgsl',
  aboutLinkData: 'engDictAboutLinkData',
  dirLabel: 'engDictDirLabel',
  dirEnMy: 'engDictDirEnMy',
  dirMyEn: 'engDictDirMyEn',
  introMy: 'engDictIntroMy',
  fieldLabelMy: 'engDictFieldLabelMy',
  helpMy: 'engDictHelpMy',
  noticeMy: 'engDictNoticeMy',
  shortMy: 'engDictShortMy',
  noneMy: 'engDictNoneMy',
  noneHelpMy: 'engDictNoneHelpMy',
  hintToMy: 'engDictHintToMy',
  hintToEn: 'engDictHintToEn',
  hintSwitch: 'engDictHintSwitch',
  didYouMean: 'engDictDidYouMean',
  matchExact: 'engDictMatchExact',
  matchStem: 'engDictMatchStem',
  matchPrefix: 'engDictMatchPrefix',
  matchWord: 'engDictMatchWord',
  seeAll: 'engDictSeeAll',
  showMore: 'engDictShowMore',
  limit: 'engDictLimit',
} as const satisfies Record<string, MessageKey>;

export type Labels = Record<keyof typeof labelKeys, string>;

export const labelsFor = (text: (key: MessageKey) => string): Labels =>
  Object.fromEntries(
    Object.entries(labelKeys).map(([name, key]) => [name, text(key)]),
  ) as Labels;

/** Fills `{name}` placeholders; the island does not load the message catalogue. */
export const fill = (
  template: string,
  values: Record<string, string | number>,
): string =>
  template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );

/** The words for a verdict. */
export const verdictLabel = (labels: Labels, verdict: Verdict): string =>
  ({
    good: labels.verdictGood,
    fix: labels.verdictFix,
    fix_unsure: labels.verdictUnsure,
  })[verdict];
