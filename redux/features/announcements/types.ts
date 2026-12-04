import type { Schemas } from '@/lib/api/types';

export type Announcement = Schemas['Announcement'];
export type AnnouncementInput = Schemas['CreateAnnouncement'];
export type AnnouncementUpdate = Schemas['UpdateAnnouncement'];
export type AnnouncementAudience = Announcement['audience'];
