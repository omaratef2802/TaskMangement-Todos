import { HttpErrorResponse } from '@angular/common/http';

type Language = 'en' | 'ar';
type MessageKey =
  | 'network'
  | 'login'
  | 'session'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'tooLarge'
  | 'fileType'
  | 'validation'
  | 'rateLimit'
  | 'server'
  | 'generic';

const messages: Record<Language, Record<MessageKey, string>> = {
  en: {
    network: "We couldn't connect to TaskFlow. Check your internet connection and try again.",
    login: "The email address or password is incorrect.",
    session: "Your session has expired. Please sign in again.",
    forbidden: "You don't have permission to do this.",
    notFound: "This item is no longer available. It may have been removed.",
    conflict: "These details are already in use. Please check them and try again.",
    tooLarge: "This file is too large. Choose a smaller file and try again.",
    fileType: "This file type isn't supported. Choose another file.",
    validation: "Some information is missing or invalid. Check the fields and try again.",
    rateLimit: "Too many attempts. Please wait a moment and try again.",
    server: "TaskFlow is temporarily unavailable. Please try again in a little while.",
    generic: "Something went wrong. Please try again."
  },
  ar: {
    network: "مش قادرين نوصل لـ TaskFlow. اتأكد من اتصال الإنترنت وجرب تاني.",
    login: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    session: "انتهت جلسة تسجيل الدخول. سجّل دخولك مرة تانية.",
    forbidden: "مش عندك صلاحية لتنفيذ الإجراء ده.",
    notFound: "العنصر ده مش متاح دلوقتي، ممكن يكون اتحذف.",
    conflict: "البيانات دي مستخدمة بالفعل. راجعها وجرب تاني.",
    tooLarge: "حجم الملف كبير. اختار ملف أصغر وجرب تاني.",
    fileType: "نوع الملف ده غير مدعوم. اختار ملف من نوع تاني.",
    validation: "فيه بيانات ناقصة أو غير صحيحة. راجع الحقول وجرب تاني.",
    rateLimit: "محاولات كتير في وقت قصير. استنى لحظة وجرب تاني.",
    server: "خدمة TaskFlow غير متاحة مؤقتًا. جرب تاني بعد شوية.",
    generic: "حصلت مشكلة غير متوقعة. جرب تاني."
  }
};

export function friendlyErrorMessage(error: unknown): string {
  const language: Language = (() => {
    try {
      return localStorage.getItem('todos_lang') === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  })();

  const text = messages[language];
  if (!(error instanceof HttpErrorResponse)) return text.generic;

  if (error.status === 0) return text.network;

  const url = error.url || '';
  if (error.status === 401) {
    return /\/user\/login(?:\?|$)/i.test(url) ? text.login : text.session;
  }

  switch (error.status) {
    case 403: return text.forbidden;
    case 404: return text.notFound;
    case 409: return text.conflict;
    case 413: return text.tooLarge;
    case 415: return text.fileType;
    case 400:
    case 422: return text.validation;
    case 429: return text.rateLimit;
    default:
      return error.status >= 500 ? text.server : text.generic;
  }
}
