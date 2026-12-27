# User Interview Guide

Status: **prepared, interviews scheduled**. This guide is used for 3–5 semi-structured interviews that complement the survey in `docs/evidence-of-relevance.md`. The interviews check the assumptions that the survey could not verify.

## 1. Purpose and assumptions to check

| ID | Assumption (not yet verified) | Related requirement | Questions |
|---|---|---|---|
| A1 | People check suspicious messages themselves and would use an external tool before acting | FR-01, web-first MVP | Q4–Q7 |
| A2 | A short explanation (indicators) increases trust in the result more than a bare label | FR-03 | Q8–Q10 |
| A3 | Users accept forwarding a message to a Telegram bot or giving an app access to SMS | FR-11, Android SMS app | Q11–Q13 |
| A4 | Users accept that a message hash and a masked preview are stored, but not the full text | NFR-06 | Q14–Q15 |
| A5 | IT support staff and small businesses would use the tool to triage reported messages | Target users | Q16–Q18 (only for the IT / business respondent) |

## 2. Respondents

Five respondents with different profiles, recruited from the author's contacts. Names are not recorded in the repository; each respondent gets an ID.

| ID | Profile | Why this profile |
|---|---|---|
| P1 | Student, 18–24 | Main survey group; active in messengers |
| P2 | Working adult, 30–45 | Online banking, delivery and marketplace messages |
| P3 | Older adult, 55+ | Group most often targeted by impersonation scams |
| P4 | IT support / helpdesk specialist | Checks assumption A5; receives reports from employees |
| P5 | Small business owner or employee | Checks assumption A5; no dedicated security team |

## 3. Procedure

- **Format:** one-to-one, in person or by video call, 15–20 minutes, in Russian or Kazakh as the respondent prefers.
- **Consent:** the consent text (section 4) is read before the interview. Audio or video is recorded only with explicit consent; otherwise the interviewer takes notes.
- **Recording storage:** recordings are kept in a private Google Drive folder shared only with the instructor and the supervisor. They are **not** committed to the repository.
- **In the repository:** only anonymised notes per respondent (`P1.md` … `P5.md`, template in section 6) and the summary (section 7). Names, phone numbers, bank names tied to a person and screenshots of private messages are removed.
- **Interviewer:** Marat Danial Samaluly. Questions are asked in the order below; follow-up questions ("why?", "can you give an example?") are allowed. The prototype is shown only after Q7, so the first answers are not influenced by it.

## 4. Consent text (read aloud)

> Здравствуйте! Я студент Astana IT University и делаю дипломный проект — веб-платформу, которая помогает проверять подозрительные сообщения. Интервью займёт 15–20 минут. Ваше имя нигде не будет указано, в отчёте вы будете как «Респондент 1». Можно ли записать разговор (аудио/видео)? Запись увидят только мой преподаватель и руководитель. Вы можете не отвечать на любой вопрос и остановить интервью в любой момент. Вы согласны?

## 5. Questions

Questions are asked in Russian (or Kazakh); the English line is the meaning used in the analysis.

### Block A — Background (2 min)
- **Q1.** Сколько вам лет (примерно) и чем вы занимаетесь? — *Age group and occupation.*
- **Q2.** Какими мессенджерами и каналами пользуетесь каждый день (SMS, WhatsApp, Telegram, почта)? — *Daily channels.*
- **Q3.** Какой у вас телефон — Android или iPhone? — *Platform (relevant for the Android SMS app).*

### Block B — Current experience (5 min)
- **Q4.** Расскажите о последнем подозрительном сообщении, которое вы получили. Откуда оно пришло и что в нём было? — *Recent example (no screenshots, no personal data).*
- **Q5.** Как вы поняли, что это мошенничество? Что вас насторожило? — *Cues people use.*
- **Q6.** Что вы обычно делаете, если не уверены: спрашиваете кого-то, ищете в интернете, игнорируете? — *Current coping behaviour.*
- **Q7.** Были ли случаи, когда вы или знакомые всё-таки поверили такому сообщению? Что помогло бы не поверить? — *Losses and missed cues.*

### Block C — The tool and the explanation (5 min; show the prototype after Q7)
- **Q8.** Вот пример: вы вставляете текст, и сервис показывает «Мошенничество, 94%». Вы бы этому поверили? Почему? — *Trust in a bare label.*
- **Q9.** А теперь тот же результат с причинами: «ссылка ведёт не на сайт банка», «срочность», «просят код из SMS». Изменилось ли ваше доверие? — *Effect of indicators (A2).*
- **Q10.** Какие причины или подсказки вам были бы понятнее всего? Что лишнее? — *Preferred explanation content.*

### Block D — Channels (3 min)
- **Q11.** Удобнее проверять сообщение на сайте, переслать его в Telegram-бот или чтобы приложение проверяло SMS само? Почему? — *Channel preference (A1, A3).*
- **Q12.** Дали бы вы приложению доступ к входящим SMS, если оно только предупреждает и ничего не удаляет? Что вас бы остановило? — *Acceptance of SMS access (A3).*
- **Q13.** Как вы хотите получить предупреждение: уведомление, сообщение от бота, ничего — сами проверите? — *Warning delivery (FR-12).*

### Block E — Privacy (2 min)
- **Q14.** Что для вас допустимо хранить сервису: ничего, только результат, или результат и короткий фрагмент без ссылок и номеров? — *Retention preference (A4).*
- **Q15.** Что заставило бы вас не доверять такому сервису? — *Trust barriers.*

### Block F — Only for P4 (IT support) and P5 (business) (3 min)
- **Q16.** Как сотрудники сейчас сообщают вам о подозрительных сообщениях и как вы их проверяете? — *Current triage process (A5).*
- **Q17.** Пригодился бы вам общий сервис или API для быстрой проверки? Что в нём обязательно должно быть? — *Organisational need, API (FR-05).*
- **Q18.** Что мешает внедрить такой инструмент у вас (политика, доверие, деньги)? — *Adoption barriers.*

### Closing (1 min)
- **Q19.** Есть ли что-то, что мы не спросили, но это важно? — *Open input.*

## 6. Note template (one file per respondent, `P1.md` … `P5.md`)

```markdown
# Interview P<n>
- Date / duration / format: 
- Profile: <age group, occupation>; phone: Android / iPhone
- Recording: yes (stored in the private Drive folder) / no, notes only

| Question | Answer (short paraphrase or short quote, no personal data) |
|---|---|
| Q1–Q3 | |
| Q4–Q7 | |
| Q8–Q10 | |
| Q11–Q13 | |
| Q14–Q15 | |
| Q16–Q18 (P4, P5) | |
| Q19 | |

**Assumptions:** A1 confirmed / refuted / unclear — reason; A2 …; A3 …; A4 …; A5 …
**New requirements or changes:** 
```

## 7. Summary (filled after the interviews)

| Assumption | P1 | P2 | P3 | P4 | P5 | Result | Effect on requirements |
|---|---|---|---|---|---|---|---|
| A1 | | | | | | | |
| A2 | | | | | | | |
| A3 | | | | | | | |
| A4 | | | | | | | |
| A5 | – | – | – | | | | |

A finding counts as **verified** when at least 3 of the relevant respondents support it; otherwise it stays an assumption and is reported as such.
