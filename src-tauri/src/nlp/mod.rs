//! Pure-Rust, zero-AI, offline deterministic task quick-syntax parser (`< 1 ms`).
//! Parses explicit keyboard quick-syntax: `#tags`, priorities (`p1`, `!1`, `p3`, `acil`,
//! `important`), calendar dates (`bugün`, `yarın`, `salı`, `25 Aralık`, `2026-12-25`),
//! and exact numeric clock times (`13:30`, `1.30'da`, `5:30pm`, `saat 2 buçuk`).

pub mod lexicon;
pub mod normalize;
pub mod parser;

use std::time::Instant;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use self::parser::{parse_iso_date, parse_task_text};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedTaskResult {
    pub raw_input: String,
    pub clean_title: String,
    pub due_date: Option<String>,
    pub due_time: Option<String>,
    pub priority: Option<String>,
    pub important: bool,
    pub tags: Vec<String>,
    pub matched_date_phrase: Option<String>,
    pub matched_time_phrase: Option<String>,
    pub matched_priority_phrase: Option<String>,
    pub latency_us: u64,
}

/// Parses typed task quick-syntax in `< 1 ms` with zero probabilistic guessing and zero DB queries.
pub fn parse_task_quick_syntax(input: &str, today_iso: Option<&str>) -> ParsedTaskResult {
    let started = Instant::now();
    let today = today_iso.and_then(parse_iso_date).unwrap_or_else(|| {
        OffsetDateTime::now_local()
            .unwrap_or_else(|_| OffsetDateTime::now_utc())
            .date()
    });

    let draft = parse_task_text(input, today);

    ParsedTaskResult {
        raw_input: draft.raw_input,
        clean_title: draft.clean_title,
        due_date: draft.due_date,
        due_time: draft.due_time,
        priority: draft.priority,
        important: draft.important,
        tags: draft.tags,
        matched_date_phrase: draft.matched_date_phrase,
        matched_time_phrase: draft.matched_time_phrase,
        matched_priority_phrase: draft.matched_priority_phrase,
        latency_us: started.elapsed().as_micros() as u64,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quick_syntax_parses_turkish_next_monday_and_dot_time_accurately() {
        // Friday 2026-12-18 -> Next Monday is 2026-12-21, 1.30'da -> 13:30
        let res =
            parse_task_quick_syntax("Gelecek Pazartesi 1.30'da toplantım.", Some("2026-12-18"));
        assert_eq!(res.due_date.as_deref(), Some("2026-12-21"));
        assert_eq!(res.due_time.as_deref(), Some("13:30"));
        assert_eq!(res.clean_title, "Toplantım");
    }

    #[test]
    fn quick_syntax_parses_turkish_tomorrow_and_important_flags() {
        let res = parse_task_quick_syntax("Yarın çok önemli bir görüşmem var", Some("2026-12-18"));
        assert_eq!(res.due_date.as_deref(), Some("2026-12-19"));
        assert_eq!(res.priority.as_deref(), Some("high"));
        assert!(res.important);
        assert_eq!(res.clean_title, "Çok önemli bir görüşmem var");
    }

    #[test]
    fn quick_syntax_disambiguates_periods_and_guards_measurements() {
        // Night 1.30 stays 01:30
        let night = parse_task_quick_syntax("Gece 1.30'da uçuşum var", Some("2026-12-18"));
        assert_eq!(night.due_time.as_deref(), Some("01:30"));
        assert_eq!(night.due_date.as_deref(), Some("2026-12-18"));

        // Morning 7.30 stays 07:30
        let morning = parse_task_quick_syntax("Yarın sabah 7.30'da koşu", Some("2026-12-18"));
        assert_eq!(morning.due_date.as_deref(), Some("2026-12-19"));
        assert_eq!(morning.due_time.as_deref(), Some("07:30"));
        assert_eq!(morning.clean_title, "Koşu");

        // Relative offset + numeric half-past (`saat 2 buçukta`)
        let half = parse_task_quick_syntax(
            "3 gün sonra saat 2 buçukta dişçi randevusu",
            Some("2026-12-18"),
        );
        assert_eq!(half.due_date.as_deref(), Some("2026-12-21"));
        assert_eq!(half.due_time.as_deref(), Some("14:30"));
        assert_eq!(half.clean_title, "Dişçi randevusu");

        // Measurements, currencies, and software versions must NOT trigger clock time
        let milk = parse_task_quick_syntax("1.5 litre süt al", Some("2026-12-18"));
        assert_eq!(milk.due_date, None);
        assert_eq!(milk.due_time, None);
        assert_eq!(milk.clean_title, "1.5 litre süt al");

        let price = parse_task_quick_syntax("2.50 TL bozuk para ayır", Some("2026-12-18"));
        assert_eq!(price.due_time, None);

        let version = parse_task_quick_syntax("v3.10 sürümünü yayınla", Some("2026-12-18"));
        assert_eq!(version.due_time, None);
    }

    #[test]
    fn quick_syntax_parses_multilingual_dates_times_priorities_and_tags() {
        let en = parse_task_quick_syntax(
            "Tomorrow at 5:30pm review Q4 deck p1 #work",
            Some("2026-12-18"),
        );
        assert_eq!(en.due_date.as_deref(), Some("2026-12-19"));
        assert_eq!(en.due_time.as_deref(), Some("17:30"));
        assert_eq!(en.priority.as_deref(), Some("high"));
        assert!(en.important);
        assert_eq!(en.tags, vec!["work"]);
        assert_eq!(en.clean_title, "Review Q4 deck");

        let de = parse_task_quick_syntax(
            "Morgen um 14:15 dringend Kundenbericht senden",
            Some("2026-12-18"),
        );
        assert_eq!(de.due_date.as_deref(), Some("2026-12-19"));
        assert_eq!(de.due_time.as_deref(), Some("14:15"));
        assert_eq!(de.priority.as_deref(), Some("high"));

        let dec = parse_task_quick_syntax(
            "25 Aralık 2026 09:15 vergi ödemesi #finans",
            Some("2026-12-18"),
        );
        assert_eq!(dec.due_date.as_deref(), Some("2026-12-25"));
        assert_eq!(dec.due_time.as_deref(), Some("09:15"));
        assert_eq!(dec.tags, vec!["finans"]);
        assert_eq!(dec.clean_title, "Vergi ödemesi");

        let ja = parse_task_quick_syntax("明日 15時30分 会議", Some("2026-12-18"));
        assert_eq!(ja.due_date.as_deref(), Some("2026-12-19"));
        assert_eq!(ja.due_time.as_deref(), Some("15:30"));

        let ko = parse_task_quick_syntax("내일 3시30분 치과 예약", Some("2026-12-18"));
        assert_eq!(ko.due_date.as_deref(), Some("2026-12-19"));
        assert_eq!(ko.due_time.as_deref(), Some("15:30"));

        let ar = parse_task_quick_syntax("غدا 10:00 اجتماع عاجل", Some("2026-12-18"));
        assert_eq!(ar.due_date.as_deref(), Some("2026-12-19"));
        assert_eq!(ar.due_time.as_deref(), Some("10:00"));
        assert_eq!(ar.priority.as_deref(), Some("high"));

        let low = parse_task_quick_syntax("Acelesi yok garajı düzenle", Some("2026-12-18"));
        assert_eq!(low.priority.as_deref(), Some("low"));
        assert_eq!(low.clean_title, "Garajı düzenle");
    }

    #[test]
    fn quick_syntax_leaves_plain_sentences_and_spoken_words_intact() {
        let plain = parse_task_quick_syntax("Süt ve ekmek al", Some("2026-12-18"));
        assert_eq!(plain.due_date, None);
        assert_eq!(plain.due_time, None);
        assert_eq!(plain.priority, None);
        assert!(!plain.important);
        assert_eq!(plain.clean_title, "Süt ve ekmek al");

        let weekday_suffix =
            parse_task_quick_syntax("Gelecek salı günü 13:30 ekip senkronu", Some("2026-12-18"));
        assert_eq!(weekday_suffix.due_date.as_deref(), Some("2026-12-22"));
        assert_eq!(weekday_suffix.due_time.as_deref(), Some("13:30"));
        assert_eq!(weekday_suffix.clean_title, "Ekip senkronu");
    }
}
