CREATE TABLE IF NOT EXISTS regions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT ''
) STRICT;

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
) STRICT;

CREATE TABLE IF NOT EXISTS sub_tags (
  id TEXT PRIMARY KEY,
  tag_id TEXT NOT NULL REFERENCES tags(id),
  name TEXT NOT NULL,
  UNIQUE (id, tag_id)
) STRICT;

CREATE TABLE IF NOT EXISTS content (
  id TEXT PRIMARY KEY,
  region_id TEXT NOT NULL REFERENCES regions(id),
  tag_id TEXT NOT NULL REFERENCES tags(id),
  sub_tag_id TEXT NOT NULL,
  city TEXT NOT NULL CHECK (length(trim(city)) > 0),
  place TEXT NOT NULL CHECK (length(trim(place)) BETWEEN 1 AND 120),
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  image_url TEXT NOT NULL DEFAULT '',
  likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
  dislikes INTEGER NOT NULL DEFAULT 0 CHECK (dislikes >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (sub_tag_id, tag_id) REFERENCES sub_tags(id, tag_id)
) STRICT;

CREATE INDEX IF NOT EXISTS content_region_tag ON content(region_id, tag_id);
CREATE INDEX IF NOT EXISTS content_sub_tag ON content(sub_tag_id);
CREATE INDEX IF NOT EXISTS content_created_at ON content(created_at DESC);
CREATE INDEX IF NOT EXISTS content_likes ON content(likes DESC);

CREATE TABLE IF NOT EXISTS seed_versions (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE TABLE IF NOT EXISTS place_sources (
  content_id TEXT PRIMARY KEY REFERENCES content(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL,
  verified_on TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS region_translations (
  region_id TEXT NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('it', 'en')),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  PRIMARY KEY (region_id, language)
) STRICT;

CREATE TABLE IF NOT EXISTS tag_translations (
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('it', 'en')),
  name TEXT NOT NULL,
  PRIMARY KEY (tag_id, language)
) STRICT;

CREATE TABLE IF NOT EXISTS sub_tag_translations (
  sub_tag_id TEXT NOT NULL REFERENCES sub_tags(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('it', 'en')),
  name TEXT NOT NULL,
  PRIMARY KEY (sub_tag_id, language)
) STRICT;

CREATE TABLE IF NOT EXISTS content_translations (
  content_id TEXT NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('it', 'en')),
  city TEXT NOT NULL CHECK (length(trim(city)) > 0),
  place TEXT NOT NULL CHECK (length(trim(place)) BETWEEN 1 AND 120),
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  PRIMARY KEY (content_id, language)
) STRICT;
