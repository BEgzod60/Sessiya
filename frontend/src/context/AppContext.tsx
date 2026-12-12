"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";

export type Lang = "uz" | "ru" | "en";
export type Theme = "light" | "dark";

const translations = {
  uz: {
    adminPanel: "Admin panel",
    home: "Bosh sahifa",
    subjects: "Fanlar",
    menu: "Menyu",
    close: "Yopish",
    theme: "Mavzu",
    language: "Til",
    badge: "Onlayn bilim sinovi platformasi",
    heroTitle1: "Bilimingizni ",
    heroTitle2: " bilan sinab ko'ring",
    heroDesc:
      "Ro'yxatdan o'tmasdan, tezkor va qulay interfeysda fanlar bo'yicha test sessiyalarini ishlang. Har bir javobdan so'ng darhol natija va tushuntirishni ko'ring.",
    startTest: "Testni boshlash",
    subjectsTitle: "Mavjud fanlar",
    subjectsDesc: "Test ishlash uchun kerakli fanni tanlang",
    sessionsCount: "ta sessiya",
    viewSessions: "Sessiyalarni ko'rish",
    noSubjects: "Hozircha fanlar mavjud emas",
    noSubjectsDesc: "Admin panel orqali yangi fanlar va test sessiyalarini qo'shing.",
    f1Title: "Tezkor tekshiruv",
    f1Desc: "Darhol to'g'ri javob",
    f2Title: "Taymer va pauza",
    f2Desc: "Qulay vaqt nazorati",
    f3Title: "Batafsil tahlil",
    f3Desc: "Har bir savol izohi",
    f4Title: "Bepul kirish",
    f4Desc: "Ro'yxatdan o'tishsiz",
    allSubjects: "Barcha fanlar",
    questionsCount: "ta savol",
    minutes: "daqiqa",
    pause: "Pauza",
    resume: "Davom etish",
    finish: "Yakunlash",
    prev: "Oldingi",
    next: "Keyingi savol",
    finishTest: "Testni yakunlash",
    pausedTitle: "Test vaqtincha to'xtatildi",
    pausedDesc: "Taymer to'xtatilgan. Davom etish uchun tugmani bosing.",
    finalScore: "Yakuniy natija",
    totalQ: "Jami savollar",
    correctQ: "To'g'ri",
    incorrectQ: "Noto'g'ri",
    unansweredQ: "Javobsiz",
    accuracy: "Aniqlik",
    timeSpent: "Sarflangan vaqt",
    retry: "Qayta ishlash",
    backToSessions: "Sessiyalarga qaytish",
    reviewTitle: "Savollar tahlili",
    correct: "To'g'ri",
    incorrect: "Noto'g'ri",
    nextQuestion: "Keyingi savol",
    previous: "Oldingi",
    questionsLabel: "Savollar",
    answered: "Javob berildi",
    questionOf: "Savol",
    explanation: "Izoh",
    autoAdvance: "Javob berilgan savollar avtomatik keyingisiga o'tadi. Savol raqamiga bosib istalgan savolga qaytishingiz mumkin.",
    testNotFound: "Test topilmadi",
    errorOccurred: "Xatolik yuz berdi",
    answerSaveError: "Javobni saqlashda xatolik",
    finishError: "Testni yakunlashda xatolik",
    loading: "Yuklanmoqda...",
    resultNotFound: "Natija topilmadi",
    finalResult: "Yakuniy natija",
    passedMessage: "Ajoyib natija! Bilimingiz mustahkam.",
    failedMessage: "Yaxshiroq natijaga erishish uchun yana urinib ko'ring.",
    backToHome: "Bosh sahifaga qaytish",
    subjectNotFound: "Fan topilmadi",
    noSessions: "Test sessiyalari mavjud emas",
    noSessionsDesc: "Ushbu fan uchun hali nashr qilingan test sessiyalari yo'q.",
    startError: "Testni boshlashda xatolik",
    backendError: "Backend server ishlayotganligini tekshiring.",
    loadingResult: "Yuklanmoqda...",
    unanswered: "Javobsiz",
    totalQuestions: "Jami savollar",
  },
  ru: {
    adminPanel: "Админ панель",
    home: "Главная",
    subjects: "Предметы",
    menu: "Меню",
    close: "Закрыть",
    theme: "Тема",
    language: "Язык",
    badge: "Онлайн-платформа для тестирования",
    heroTitle1: "Проверьте свои знания с ",
    heroTitle2: "",
    heroDesc:
      "Решайте тесты по предметам без регистрации в быстром и удобном интерфейсе. Получайте мгновенную проверку и объяснение после каждого ответа.",
    startTest: "Начать тест",
    subjectsTitle: "Доступные предметы",
    subjectsDesc: "Выберите предмет для прохождения теста",
    sessionsCount: "сессий",
    viewSessions: "Открыть сессии",
    noSubjects: "Предметы пока отсутствуют",
    noSubjectsDesc: "Добавьте новые предметы и сессии через админ-панель.",
    f1Title: "Быстрая проверка",
    f1Desc: "Мгновенный результат",
    f2Title: "Таймер и пауза",
    f2Desc: "Удобный контроль времени",
    f3Title: "Подробный разбор",
    f3Desc: "Пояснение к вопросам",
    f4Title: "Свободный доступ",
    f4Desc: "Без регистрации",
    allSubjects: "Все предметы",
    questionsCount: "вопросов",
    minutes: "минут",
    pause: "Пауза",
    resume: "Продолжить",
    finish: "Завершить",
    prev: "Назад",
    next: "Следующий вопрос",
    finishTest: "Завершить тест",
    pausedTitle: "Тест приостановлен",
    pausedDesc: "Таймер остановлен. Нажмите кнопку для продолжения.",
    finalScore: "Итоговый результат",
    totalQ: "Всего вопросов",
    correctQ: "Правильно",
    incorrectQ: "Неправильно",
    unansweredQ: "Без ответа",
    accuracy: "Точность",
    timeSpent: "Затраченное время",
    retry: "Пройти заново",
    backToSessions: "К сессиям",
    reviewTitle: "Разбор вопросов",
    correct: "Правильно",
    incorrect: "Неправильно",
    nextQuestion: "Следующий вопрос",
    previous: "Назад",
    questionsLabel: "Вопросы",
    answered: "Отвечено",
    questionOf: "Вопрос",
    explanation: "Пояснение",
    autoAdvance: "После ответа автоматически переходит к следующему. Нажмите на номер вопроса, чтобы вернуться.",
    testNotFound: "Тест не найден",
    errorOccurred: "Произошла ошибка",
    answerSaveError: "Ошибка сохранения ответа",
    finishError: "Ошибка завершения теста",
    loading: "Загрузка...",
    resultNotFound: "Результат не найден",
    finalResult: "Итоговый результат",
    passedMessage: "Отличный результат! Знания прочные.",
    failedMessage: "Попробуйте ещё раз для лучшего результата.",
    backToHome: "На главную",
    subjectNotFound: "Предмет не найден",
    noSessions: "Тестовые сессии отсутствуют",
    noSessionsDesc: "Для этого предмета пока нет опубликованных сессий.",
    startError: "Ошибка начала теста",
    backendError: "Проверьте, запущен ли сервер.",
    loadingResult: "Загрузка...",
    unanswered: "Без ответа",
    totalQuestions: "Всего вопросов",
  },
  en: {
    adminPanel: "Admin panel",
    home: "Home",
    subjects: "Subjects",
    menu: "Menu",
    close: "Close",
    theme: "Theme",
    language: "Language",
    badge: "Online knowledge testing platform",
    heroTitle1: "Test your knowledge with ",
    heroTitle2: "",
    heroDesc:
      "Take subject tests without registration in a fast, comfortable interface. See instant feedback and explanations after every answer.",
    startTest: "Start testing",
    subjectsTitle: "Available subjects",
    subjectsDesc: "Select a subject to start a test session",
    sessionsCount: "sessions",
    viewSessions: "View sessions",
    noSubjects: "No subjects available yet",
    noSubjectsDesc: "Add new subjects and test sessions from the admin panel.",
    f1Title: "Instant check",
    f1Desc: "Immediate feedback",
    f2Title: "Timer & pause",
    f2Desc: "Flexible time control",
    f3Title: "Detailed review",
    f3Desc: "Explanations included",
    f4Title: "Free access",
    f4Desc: "No sign-up required",
    allSubjects: "All subjects",
    questionsCount: "questions",
    minutes: "minutes",
    pause: "Pause",
    resume: "Resume",
    finish: "Finish",
    prev: "Previous",
    next: "Next question",
    finishTest: "Finish test",
    pausedTitle: "Test is paused",
    pausedDesc: "The timer is stopped. Click the button to resume.",
    finalScore: "Final score",
    totalQ: "Total questions",
    correctQ: "Correct",
    incorrectQ: "Incorrect",
    unansweredQ: "Unanswered",
    accuracy: "Accuracy",
    timeSpent: "Time spent",
    retry: "Retry",
    backToSessions: "Back to sessions",
    reviewTitle: "Question review",
    correct: "Correct",
    incorrect: "Incorrect",
    nextQuestion: "Next question",
    previous: "Previous",
    questionsLabel: "Questions",
    answered: "Answered",
    questionOf: "Question",
    explanation: "Explanation",
    autoAdvance: "Answered questions move to the next one automatically. Click a question number to return.",
    testNotFound: "Test not found",
    errorOccurred: "An error occurred",
    answerSaveError: "Error saving answer",
    finishError: "Error finishing test",
    loading: "Loading...",
    resultNotFound: "Result not found",
    finalResult: "Final result",
    passedMessage: "Great result! Your knowledge is strong.",
    failedMessage: "Try again for a better result.",
    backToHome: "Back to home",
    subjectNotFound: "Subject not found",
    noSessions: "No test sessions available",
    noSessionsDesc: "No published test sessions for this subject yet.",
    startError: "Error starting test",
    backendError: "Check that the backend server is running.",
    loadingResult: "Loading...",
    unanswered: "Unanswered",
    totalQuestions: "Total questions",
  },
} as const;

interface AppContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  toggleTheme: () => void;
  t: (typeof translations)["uz"];
}

const AppContext = createContext<AppContextValue | null>(null);

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#11111F" : "#7C3AED");
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("uz");
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const savedLang = localStorage.getItem("st_lang") as Lang | null;
    if (savedLang && ["uz", "ru", "en"].includes(savedLang)) {
      setLangState(savedLang);
    }
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");
    document.documentElement.lang = savedLang || "uz";
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("st_lang", l);
    document.documentElement.lang = l;
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem("st_theme", next);
      applyTheme(next);
      return next;
    });
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        theme,
        toggleTheme,
        t: translations[lang] as (typeof translations)["uz"],
      }}
    >
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
