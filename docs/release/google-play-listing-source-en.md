# Google Play — English source for AI translations

Исходник для **Import translations using AI** («Импортируйте переводы с помощью ИИ»).

Язык исходника: **English (United States)**, код `en-US`. Консоль переводит уже сохранённый английский листинг, а не этот markdown-файл целиком. В поля листинга вставляется только текст из блоков ниже.

## Как использовать

В диалог **Импортируйте переводы с помощью ИИ** загружается не этот файл, а:

`docs/release/google-play-listing-translations.md`

Файл содержит 23 локали. Английская и русская карточки обновлены полностью. В остальных локалях уточнены будильники и резервные копии. Перед импортом проверьте локали, доступные в Play Console, и вычитайте переводы.

## Что не переводить

- **Lichka** — название приложения. Во всех языках остаётся `Lichka`.

## Лимиты Google Play

| Поле | Лимит |
|------|--------|
| App name | 30 символов |
| Short description | 80 символов |
| Full description | 4000 символов |

После генерации проверить каждый язык: перевод часто длиннее английского, особенно название и короткий текст. Обрезанный заголовок в консоль не сохраняется.

Не добавлять чужие торговые марки. Не обещать синхронизацию в фоне и хранение заметок на сервере.

---

## App name

```
Lichka: Reminders & Notes
```

## Short description

```
Set one-time or recurring reminders in a chat with yourself. Works offline.
```

## Full description

```
Lichka lets you turn a message to yourself into a reminder or an alarm. When the alert arrives, tap it to see the note in its original chat.

For example, write “Bring the keys” in your Home chat and set a reminder for tomorrow morning. Keep a photo of the key box in the same conversation. You can find both later by opening the chat.

Plan your reminders

• Send a note to save it immediately.
• Choose a date and time for a one-time reminder.
• Set a repeating interval for a routine. Each repeat replaces the previous alert for that reminder.
• Set an alarm for a time you choose. If Android allows full-screen alerts, the alarm can appear over the lock screen.

Check Scheduled to see what’s coming up or add the home screen widget. Sound, vibration and alert delivery depend on your Android settings and permissions.

Keep your notes organized

Create separate chats for work, errands and ideas. Attach photos, record voice notes and search across chats. Choose from 13 color themes.

Storage and backup

Your chats and settings are stored on your device. You can export a ZIP or choose to back up to your own Google Drive. Both archives can include photos, voice notes and chat icons. Google sign-in is only needed for Drive backup and restore.
```
