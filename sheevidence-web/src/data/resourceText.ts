// Plain-language text for each help entry, by language. Falls back to the entry itself.
export type ResText = { organization: string; purpose: string; contact: string };
export const RESOURCE_TEXT: Record<string, Partial<Record<"en" | "bn" | "ur", ResText>>> = {
  "bd-999": {
    en: {
      organization: "National Emergency Service 999",
      purpose: "If you are in danger right now. Violence, harassment or stalking of women and children counts as an emergency.",
      contact: "Call 999 (free, 24 hours)",
    },
    bn: {
      organization: "জাতীয় জরুরি সেবা ৯৯৯",
      purpose: "এখনই বিপদে থাকলে। নারী ও শিশুর ওপর সহিংসতা, হয়রানি বা পিছু নেওয়াকে জরুরি ধরা হয়।",
      contact: "৯৯৯-এ কল করুন (বিনা খরচে, ২৪ ঘণ্টা)",
    },
    ur: {
      organization: "قومی ایمرجنسی سروس 999 (بنگلہ دیش)",
      purpose: "اگر ابھی خطرے میں ہیں۔ عورتوں اور بچوں پر تشدد، ہراسانی یا پیچھا کرنا ایمرجنسی مانا جاتا ہے۔",
      contact: "999 پر کال کریں (مفت، 24 گھنٹے)",
    },
  },
  "bd-109": {
    en: {
      organization: "Helpline for violence against women and children (Ministry of Women and Children Affairs)",
      purpose: "Make a complaint, get information, and get sent to medical, legal, police or counselling help.",
      contact: "Call 109 (free, 24 hours)",
    },
    bn: {
      organization: "নারী ও শিশু নির্যাতন প্রতিরোধে ন্যাশনাল হেল্পলাইন (মহিলা ও শিশু বিষয়ক মন্ত্রণালয়)",
      purpose: "অভিযোগ করুন, তথ্য নিন, আর চিকিৎসা, আইনি, পুলিশ বা কাউন্সেলিং সাহায্যের সাথে যোগাযোগ পান।",
      contact: "১০৯-এ কল করুন (বিনা খরচে, ২৪ ঘণ্টা)",
    },
    ur: {
      organization: "عورتوں اور بچوں پر تشدد کے لیے ہیلپ لائن (بنگلہ دیش)",
      purpose: "شکایت کریں، معلومات لیں، اور علاج، قانونی، پولیس یا کونسلنگ کی مدد تک رہنمائی پائیں۔",
      contact: "109 پر کال کریں (مفت، 24 گھنٹے)",
    },
  },
  "bd-pcsw": {
    en: {
      organization: "Police Cyber Support for Women (PCSW)",
      purpose: "A police team of women officers. They help with online harassment, blackmail and other online crimes against women.",
      contact: "Hotline 01320000888 · cybersupport.women@police.gov.bd",
    },
    bn: {
      organization: "পুলিশ সাইবার সাপোর্ট ফর উইমেন (PCSW)",
      purpose: "নারী পুলিশ সদস্যদের দল। অনলাইনে হয়রানি, ব্ল্যাকমেইল বা অন্য অনলাইন অপরাধে সাহায্য করে।",
      contact: "হটলাইন 01320000888 · cybersupport.women@police.gov.bd",
    },
    ur: {
      organization: "پولیس سائبر سپورٹ فار ویمن (PCSW، بنگلہ دیش)",
      purpose: "خواتین پولیس افسران کی ٹیم۔ آن لائن ہراسانی، بلیک میلنگ اور دوسرے آن لائن جرائم میں مدد کرتی ہے۔",
      contact: "ہاٹ لائن 01320000888 · cybersupport.women@police.gov.bd",
    },
  },
  "bd-16430": {
    en: {
      organization: "National Legal Aid Services Organization (NLASO)",
      purpose: "Free legal advice and help from the government if you can't pay a lawyer.",
      contact: "Call 16430 (free)",
    },
    bn: {
      organization: "জাতীয় আইনগত সহায়তা প্রদান সংস্থা",
      purpose: "আইনজীবীর খরচ দিতে না পারলে সরকার থেকে বিনা খরচে আইনি পরামর্শ ও সাহায্য।",
      contact: "১৬৪৩০-এ কল করুন (বিনা খরচে)",
    },
    ur: {
      organization: "قومی قانونی امداد کا ادارہ (NLASO، بنگلہ دیش)",
      purpose: "اگر وکیل کی فیس نہیں دے سکتیں تو حکومت کی طرف سے مفت قانونی مشورہ اور مدد۔",
      contact: "16430 پر کال کریں (مفت)",
    },
  },
  "bd-phq-women": {
    en: {
      organization: "Police hotline for violence against women",
      purpose: "For harassment, assault, eve-teasing and sexual abuse. Open 24 hours (started March 2025).",
      contact: "01320002001 · 01320002002 · 01320002222",
    },
    bn: {
      organization: "নারী নির্যাতন রোধে পুলিশ সদর দপ্তরের হটলাইন",
      purpose: "হয়রানি, হামলা, ইভ টিজিং আর যৌন নিপীড়নের জন্য। ২৪ ঘণ্টা খোলা (মার্চ ২০২৫ থেকে)।",
      contact: "01320002001 · 01320002002 · 01320002222",
    },
    ur: {
      organization: "عورتوں پر تشدد کے لیے پولیس ہاٹ لائن (بنگلہ دیش)",
      purpose: "ہراسانی، حملہ، چھیڑ چھاڑ اور جنسی زیادتی کے لیے۔ 24 گھنٹے کھلی (مارچ 2025 سے)۔",
      contact: "01320002001 · 01320002002 · 01320002222",
    },
  },
};