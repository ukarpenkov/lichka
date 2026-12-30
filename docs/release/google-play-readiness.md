# Lichka для Google Play

Кандидат в репозитории — com.lichka, 6.0 (14), target SDK 36. Перед загрузкой проверить в Play Console, что код 14 больше всех загруженных кодов во всех треках и есть доступ к нужному треку.

Локально проверены подписи AAB и APK, структура AAB, выравнивание APK и пакетов из AAB для эмулятора arm64. У 21 библиотеки arm64-v8a и 21 библиотеки x86_64 выравнивание сегментов LOAD не меньше 16 КБ. Подписанный APK запущен на эмуляторе Android 17 со страницами памяти 16 КБ.

## Карточка

Категория Productivity / «Продуктивность». Пользователь пишет сообщение себе, назначает время и по уведомлению возвращается к записи в контексте. В [файле локалей](google-play-listing-translations.md) готовы английское и русское описания. В других переводах проверьте названия экранов и длину после правок в консоли.

Первые три скриншота должны показать одно действие от начала до конца. В чате «Дом» написать «Взять ключи», выбрать время, затем показать уведомление с переходом к записи. Следом показать расписание и виджет. Использовать демонстрационные данные. Показывать будильник отдельно от обычного повтора. Не обещать безусловную доставку или медицинский контроль.

## Перед отправкой

1. Разместить [политику](../privacy-policy.md) на общедоступной странице без авторизации, ограничений по стране и возможности редактирования посетителями. Проверить контакт разработчика, дать ссылку в Play Console и доступ к документу в настройках приложения. [Правила User Data](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en)
2. Проверить Data safety для Google Sign-In, Drive и подключённых SDK. Приложение само формирует, передаёт и читает ZIP через Drive API. Проверить тексты заметок, фото, голосовые записи, настройки и идентификаторы. Отдельно оценить сбор, передачу третьим сторонам и добровольность. Отсутствие собственного сервера само по себе не даёт оснований выбрать «данные не собираются». [Data safety, включая вопрос про Drive](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en)
3. Проверить в App content декларации USE_EXACT_ALARM и USE_FULL_SCREEN_INTENT. Google оценивает основную функцию. Показать реальный сценарий создания будильника, заблокированный экран и действия пользователя. Отдельно показать обычное напоминание. Если оснований для автоматического доступа нет, перейти на SCHEDULE_EXACT_ALARM с запросом доступа и обработкой отказа во всех путях планирования, включая восстановление и откладывание. Android 14+ требует проверки canUseFullScreenIntent и обычного уведомления при отказе. [Правила разрешений](https://support.google.com/googleplay/android-developer/answer/9888170?hl=en) · [Точные сигналы](https://developer.android.com/develop/background-work/services/alarms)
4. В 6.0 сохранён прямой запрос исключения из оптимизации батареи при создании будильника. Android Lint отмечает его предупреждением BatteryLife. Перед публикацией сравнить доставку с разрешением и без него на физических устройствах. Для прямого запроса нужно подтвердить, что ограничения Doze мешают основной функции. Проверить отдельно обычные и периодические напоминания, будильники с заблокированным экраном, громкость каждого канала и режим «Не беспокоить». [Doze и условия запроса исключения](https://developer.android.com/training/monitoring-device-state/doze-standby)
5. Проверить доступ ревьюера ко всем функциям, возрастной рейтинг, аудиторию, рекламу, декларацию о здоровье, контактный email, верификацию разработчика и регистрацию пакета. Для нового личного аккаунта, подпадающего под требование закрытого тестирования, подтвердить 12 участников непрерывно 14 дней и доступ к production. Указывать только проверенные данные. [App content](https://support.google.com/googleplay/android-developer/answer/9859455) · [Тестирование](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) · [Регистрация](https://support.google.com/googleplay/android-developer/answer/16984799?hl=en)
6. Проверить итоговый подписанный AAB во внутреннем треке. Сверить API, совместимость с 16 КБ, отчёт предварительного тестирования и вход в Drive с сертификатом Play App Signing. Восстановить тестовую копию с фото и голосом. [Target SDK](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en) · [16 КБ](https://developer.android.com/guide/practices/page-sizes)
7. На чистой установке и после обновления проверить отказ в разрешениях и повторную выдачу, фон, блокировку, перезагрузку и два параллельных расписания. [Сценарий проверки повторов](../bugs/repeated-notification-alerts.md)

## Текст для ревьюера

Core features work offline without signing in. Create a chat, enter a note and use the scheduling controls to select a reminder, a repeating interval or an alarm. Check Scheduled for the next event. To test a repeat, leave the first notification unread until the next interval. The latest alert replaces the previous one for that series. Google sign-in is optional and is used only for backup and restore in Settings. Use a test account and sample content for the Drive workflow.

Дополнить инструкцию конкретным способом доступа к Drive для ревьюера согласно настройкам OAuth и разделу App access. Проверить доступ на чистой установке из Play.
