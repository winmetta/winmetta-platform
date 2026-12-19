import { z } from 'zod';
import { DateTime, IANAZone } from 'luxon';
import { postLanguages } from './posts/languages.ts';
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const text = z.string().trim().min(1);
const language = text.refine((value) => {
  try {
    return Intl.getCanonicalLocales(value).length === 1;
  } catch {
    return false;
  }
}, 'Use a BCP 47 language tag');
const url = z
  .url()
  .refine(
    (value) => ['https:', 'http:'].includes(new URL(value).protocol),
    'Use an HTTP(S) URL',
  );
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => DateTime.fromISO(value).isValid, 'Invalid date');
const display = z.object({ title: text, description: text });
const translations = z
  .record(language, display)
  .refine(
    (value) => Object.keys(value).length > 0,
    'At least one translation required',
  );
const editorial = z.object({
  id,
  sourceLanguage: language,
  translations,
  sourceUrl: url,
  verifiedAt: date,
});
function hasSource(value: z.infer<typeof editorial>): boolean {
  return value.translations[value.sourceLanguage] !== undefined;
}
export const pageSchema = editorial
  .extend({ pageId: id })
  .refine(hasSource, 'Source translation required');
export const categorySchema = editorial.refine(
  hasSource,
  'Source translation required',
);
export const resourceTypes = [
  'book',
  'pdf',
  'app',
  'audio',
  'video',
  'image',
  'slides',
  'blog',
  'link',
] as const;
export const resourceSchema = editorial
  .extend({
    type: z.enum(resourceTypes),
    categories: z.array(id).min(1),
    languages: z.array(language).min(1),
    authors: z.array(text).default([]),
    tags: z.array(text).default([]),
    links: z
      .array(
        z.object({
          url,
          label: text,
          format: text.optional(),
          mimeType: text.optional(),
          sizeBytes: z.number().int().nonnegative().optional(),
          platform: z
            .enum(['web', 'android', 'ios', 'windows', 'macos', 'linux'])
            .optional(),
        }),
      )
      .min(1),
  })
  .refine(hasSource, 'Source translation required');
export const recurrenceSchema = z.object({
  timezone: text.refine(
    (value) => IANAZone.isValidZone(value),
    'Use an IANA timezone',
  ),
  weekday: z.number().int().min(1).max(7), // ISO Monday=1, Sunday=7
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
});
export const classSlotSchema = recurrenceSchema.extend({
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
});
const meetingId = z.string().regex(/^\d{3} \d{4} \d{4}$/);
export const linkKinds = [
  'recordings',
  'teacher',
  'course',
  'reading',
] as const;
export const classSchema = editorial
  .extend({
    kind: z.enum(['class', 'study-group']),
    teacherId: id.optional(),
    languages: z.array(language).min(1),
    status: z.enum(['active', 'archived']),
    recurrences: z.array(classSlotSchema).default([]),
    meetingId: meetingId.optional(),
    joinUrl: url.optional(),
    publicPasscode: text.optional(),
    streamed: z.boolean().default(false),
    links: z.array(z.object({ kind: z.enum(linkKinds), url })).default([]),
    curriculum: z.enum(['llb', 'pgtp']).optional(),
  })
  .refine(hasSource, 'Source translation required')
  .refine(
    (value) =>
      value.status === 'archived'
        ? value.recurrences.length === 0 &&
          !value.meetingId &&
          !value.joinUrl &&
          !value.publicPasscode
        : value.recurrences.length > 0,
    'Active classes need a weekly slot; archived classes must not carry schedule or meeting details',
  )
  .refine(
    (value) => !value.streamed || value.kind === 'class',
    'Only classes are live-streamed',
  );
export type ClassRecord = z.infer<typeof classSchema>;
export type ClassSlot = z.infer<typeof classSlotSchema>;

const localized = z.record(language, text);
const hasLanguage = (value: Record<string, unknown>, lang: string): boolean =>
  value[lang] !== undefined;
export const teacherSchema = z
  .object({
    id,
    sourceLanguage: language,
    names: localized,
    place: localized.optional(),
    photo: text.optional(),
    bio: z.record(
      language,
      z.object({
        sections: z
          .array(
            z.object({
              heading: text.optional(),
              paragraphs: z.array(text).min(1),
            }),
          )
          .min(1),
        // Draft translations show a visible note until a Burmese speaker marks them reviewed.
        reviewed: z.boolean(),
      }),
    ),
    bioSourceUrl: url,
    sourceUrl: url,
    verifiedAt: date,
  })
  .refine(
    (value) =>
      hasLanguage(value.names, value.sourceLanguage) &&
      hasLanguage(value.bio, value.sourceLanguage),
    'Name and biography in the source language are required',
  );
export type Teacher = z.infer<typeof teacherSchema>;

export const channelsSchema = z.object({ youtube: url, facebook: url });

export const retreatSchema = z
  .object({
    id,
    status: z.enum(['past', 'upcoming']),
    format: z.enum(['online', 'onsite', 'hybrid']),
    days: z.number().int().min(1).max(31),
    startDate: date,
    endDate: date,
    timezone: text.refine((value) => IANAZone.isValidZone(value)),
    teacherIds: z.array(id).min(1),
    languages: z.array(language).min(1),
    sourceLanguage: language,
    translations: translations,
    series: z.string().optional(),
    venue: z
      .object({
        name: localized,
        city: text,
        address: text.optional(),
        mapUrl: url.optional(),
      })
      .optional(),
    bannerImage: text.optional(),
    sessions: z
      .array(
        z.object({
          day: z.number().int().min(0).max(31),
          part: z.enum(['opening', 'morning', 'evening', 'closing', 'other']),
          title: text,
          youtubeUrl: url.optional(),
          postUrl: url.optional(),
        }),
      )
      .default([]),
    timetables: z.array(z.object({ label: text, url })).default([]),
    notes: z.array(z.object({ label: text, url })).default([]),
    playlistUrl: url.optional(),
    sourceUrl: url,
    verifiedAt: date,
  })
  .refine((value) => value.endDate >= value.startDate, 'End before start')
  .refine(
    (value) => value.format === 'online' || value.venue !== undefined,
    'Onsite and hybrid retreats need a venue',
  )
  .refine(
    (value) => hasLanguage(value.translations, value.sourceLanguage),
    'Source translation required',
  );
export type Retreat = z.infer<typeof retreatSchema>;

// Generated from the S3 bucket by scripts/generate-library-manifest.mjs.
export const libraryFileSchema = z.object({
  id,
  key: text,
  title: text,
  titleNote: text.optional(),
  tags: z.array(text),
  tagPath: z.array(text),
  language,
  sizeBytes: z.number().int().nonnegative(),
  // Physical PDF page count (pdfinfo). Optional: a new book has none until it is counted.
  pages: z.number().int().positive().optional(),
  format: z.literal('pdf'),
  lastModified: z.iso.datetime(),
});
// One folder of the S3 bucket. The id is assigned once by the generator and then kept, so folder
// page URLs survive a folder being renamed (update `path` by hand). `path` is the exact key prefix.
export const folderEntrySchema = z.object({
  id: z.string().regex(/^f[0-9]{3,}$/),
  path: text,
});
export type FolderEntry = z.infer<typeof folderEntrySchema>;
export type LibraryFile = z.infer<typeof libraryFileSchema>;
export type Resource = z.infer<typeof resourceSchema>;
export type Recurrence = z.infer<typeof recurrenceSchema>;
// Dhamma posts: one markdown file per post (src/content/posts/, checked by lib/posts/validate.ts)
// and a tag registry with interface labels (src/content/post-tags.json).
// One tag: a permanent URL slug and its name in every post language. The English name is the
// main tag; the others are aliases (lib/posts/tags.ts).
export const postTagSchema = z.strictObject({
  slug: text,
  en: text,
  my: text,
  'zh-Hans': text,
});
export const postSchema = z.object({
  created: date,
  updated: date,
  tags: z.array(id).min(1),
  sections: z
    .array(
      z.object({
        lang: z.enum(postLanguages),
        title: text,
        html: z.string().min(1),
        /** Plain text of the section, for the search index (lib/posts/search-docs.ts). */
        text: z.string(),
      }),
    )
    .length(postLanguages.length),
});
export type PostTagRecord = z.infer<typeof postTagSchema>;
export type PostRecord = z.infer<typeof postSchema>;
// Donation page (docs/donations.md): Win Metta's own details and other organizations that
// donors give to directly. Zelle details here are the ones the organization approved for the
// winmetta.org donation page (the donation exception in AGENTS.md §2); nothing else personal.
const email = z.email();
/** A Zelle recipient is an email address or a US phone number written as (480) 555-0100. */
const zelleAddress = z.union([
  email,
  z.string().regex(/^\(\d{3}\) \d{3}-\d{4}$/),
]);
const bilingual = z.object({ en: text, my: text });
const address = z.array(text).min(1);
export const donationSchema = z.object({
  winMetta: z.object({
    zelle: email,
    zelleName: text,
    checkPayee: text,
    mailingAddress: address,
    ein: z.string().regex(/^\d{2}-\d{7}$/),
    receiptEmail: email,
  }),
  otherPayees: z
    .array(
      z
        .object({
          id,
          names: bilingual,
          place: bilingual,
          teachers: z.array(id),
          zelle: z
            .array(
              z.object({
                /** Whose account it is, when a card lists more than one. */
                label: bilingual.optional(),
                address: zelleAddress,
                registeredName: text,
              }),
            )
            .default([]),
          check: z.object({ payee: text, address }).optional(),
        })
        .refine(
          (payee) => payee.zelle.length > 0 || payee.check,
          'A payee needs Zelle or check details',
        ),
    )
    .refine(
      (payees) =>
        new Set(payees.map((payee) => payee.id)).size === payees.length,
      'Payee ids must be unique',
    ),
});
export type Donation = z.infer<typeof donationSchema>;
export type OtherPayee = Donation['otherPayees'][number];

/** A reference guide page (src/content/guides): the title is the page heading. */
export const guideSchema = z.object({ title: text });
