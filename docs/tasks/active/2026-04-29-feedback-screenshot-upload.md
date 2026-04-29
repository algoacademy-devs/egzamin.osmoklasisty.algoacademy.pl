---
id: 2026-04-29-feedback-screenshot-upload
status: active
priority: P2
created: 2026-04-29
updated: 2026-04-29 21:35
blocks: []
blocked-by: []
owner: devs@algoacademy.pl
---

# Feedback popover: optional screenshot attachment

## Cel
Użytkownik może w widgecie "Co możemy poprawić?" dołączyć jedno
zdjęcie/screenshot (kamera lub plik z dysku). Załącznik trafia jako native
image attachment do Discord webhooka, więc zespół widzi miniaturę inline
(bez klikania URL-i, bez base64 dumpu).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
CEO request 2026-04-29: "często łatwiej coś pokazać niż opisać". Przed
launch market window (May 2026) ścieżka feedback → naprawa musi być jak
najkrótsza. Tekstowe zgłoszenia w stylu "coś nie działa na zadaniu 12"
zmuszają zespół do detektywistyki. Screenshot z zaznaczeniem od razu
pokazuje co jest źle. Zerowy koszt po stronie usera (jeden tap), duży
zysk po stronie ops.

## Stan pracy (rolling log)

- 2026-04-29 21:35 — utworzony task file, branch `feat/feedback-screenshot-upload`
  z `main` (`d1965d1`).
- 2026-04-29 21:40 — UI: file input + preview thumbnail + clear button
  w `FeedbackPopover`. Akceptowane MIME: `image/png|jpeg|webp|gif`,
  max 5 MB. Walidacja klient-side (size/MIME) z błędem inline.
- 2026-04-29 21:45 — Klient wysyła `multipart/form-data` gdy plik
  obecny (`payload` field z JSON-em + `screenshot` field z plikiem),
  inaczej zachowuje istniejący JSON path (zgodne wstecznie).
- 2026-04-29 21:55 — Serwer `/api/feedback` rozróżnia content-type:
  multipart → parsuje FormData, waliduje plik (MIME allowlist, max 5 MB),
  forwardue do Discord webhooka jako multipart `payload_json` +
  `files[0]` z `image.url = "attachment://screenshot.<ext>"` w embedzie,
  żeby Discord pokazał inline preview. Loguje `has_screenshot`,
  `screenshot_size_bytes`, `screenshot_mime` — NIE loguje contentu
  zdjęcia (zgodnie z observability rules w `events.ts`).

## Edge cases / gotchas

- Discord webhook wymaga `payload_json` (string) jako form field — NIE
  `payload` (potocznie używana nazwa). Użyte `payload_json` zgodnie z
  Discord API docs.
- `image.url = "attachment://<filename>"` w embed-cie to magiczny
  protokół Discordu — pozwala na inline preview pliku załączonego w tym
  samym multipart requesty. Bez tego załącznik byłby jako separatny
  download, nie inline.
- Sanityzacja nazwy pliku: server używa fixed name `screenshot.<ext>`
  — nie ufamy `file.name` z klienta (path traversal, dziwne znaki w
  Discord).
- File picker bez `capture` attribute → użytkownik dostaje natywny
  picker (galeria + camera na mobile, dysk na desktop). Świadomie nie
  forsujemy kamery, bo screenshoty z galerii to częsty use case.

## Decyzje podjęte w trakcie

- `[AGENT]` Max size: 5 MB. Większość screenshotów telefonów <2 MB,
  zostawiamy zapas. Discord webhook limit to 8 MB (na free serverze) /
  25 MB (na boosted).
- `[AGENT]` Allowlist MIME: PNG, JPEG, WebP, GIF. Wystarczy na
  screenshoty/zdjęcia; nie wpuszczamy SVG (XSS w viewerach).
- `[AGENT]` Single-file only. Multi-file = scope creep, pierwsza wersja
  prosta.

## Acceptance criteria

- [x] Pole "Dodaj zdjęcie" widoczne w popoverze pod textarea.
- [x] Po wybraniu pliku: thumbnail + nazwa + rozmiar + przycisk usunięcia.
- [x] Klient blokuje submit gdy plik > 5 MB albo nieobsługiwany MIME
  (komunikat inline).
- [x] Serwer odrzuca multipart bez `payload` field, plik > 5 MB albo
  zły MIME (400 z czytelnym message).
- [x] Discord wiadomość pokazuje obrazek inline (image embed), nie
  jako attachment-link.
- [x] tsc / lint / build zielone.
- [x] Brak regresji na ścieżce bez pliku (istniejący JSON path działa).

## Next concrete step

Jeśli walka się kończy — push branch, otwórz PR do `main`. Po review
landing tylko kosmetyka (np. drag-and-drop area zamiast plain input)
może być iterowana w follow-up PR.

## Open questions / needs user input

- (none)

## Research / sources actually used

- Discord webhook docs — multipart upload z `payload_json` + `files[N]`,
  oraz `attachment://<filename>` reference w embed image URL.
- Existing pattern w `src/app/api/feedback/route.ts` — log shape,
  errorResponse helper, rate limit.
