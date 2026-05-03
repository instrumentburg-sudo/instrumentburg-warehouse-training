# Учебный модуль калькулятора

Статичная версия курса для публикации на VPS или GitHub Pages.

## Файлы

- `index.html` — оболочка единого окна.
- `training.css` — дизайн-токены и адаптивная раскладка.
- `training-data.js` — уроки, медиа, тесты и проходной балл.
- `training-app.js` — навигация, мини-тесты и прогресс в `localStorage`.
- `screenshots/` — текущие скриншоты калькулятора.
- `nlm/` — место для слайдов и инфографики из NotebookLM/Я.Диска/VPS.

## Как добавить NLM-материалы

1. Положить изображения или PDF в `public/training/nlm/`.
2. В `training-data.js` заменить `media` на относительный путь, например `nlm/01-overview.png`.
3. Проверить `npm run test:unit -- src/lib/__tests__/training-module.test.ts`.

Для VPS достаточно отдать всю папку `public/training/` как статический каталог.
