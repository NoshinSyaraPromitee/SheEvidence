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
  "pk-15": {
    en: { organization: "Police Emergency 15", purpose: "If you are in danger right now. Online crime reported on 15 is also sent to the cybercrime agency.", contact: "Call 15" },
    bn: { organization: "পুলিশ জরুরি সেবা ১৫ (পাকিস্তান)", purpose: "এখনই বিপদে থাকলে। ১৫-এ জানানো অনলাইন অপরাধ সাইবার অপরাধ সংস্থার কাছেও যায়।", contact: "১৫-এ কল করুন" },
    ur: { organization: "پولیس ایمرجنسی 15", purpose: "اگر ابھی خطرے میں ہیں۔ 15 پر بتایا گیا آن لائن جرم سائبر کرائم ادارے کو بھی بھیجا جاتا ہے۔", contact: "15 پر کال کریں" },
  },
  "pk-1099": {
    en: { organization: "Human Rights Helpline 1099 (Ministry of Human Rights)", purpose: "Free legal advice and help, including for violence against women.", contact: "Call 1099 (free) · WhatsApp 0333-9085709" },
    bn: { organization: "মানবাধিকার হেল্পলাইন ১০৯৯ (পাকিস্তান)", purpose: "বিনা খরচে আইনি পরামর্শ ও সাহায্য, নারীর ওপর সহিংসতার ক্ষেত্রেও।", contact: "১০৯৯-এ কল করুন (বিনা খরচে) · হোয়াটসঅ্যাপ 0333-9085709" },
    ur: { organization: "انسانی حقوق ہیلپ لائن 1099 (وزارتِ انسانی حقوق)", purpose: "مفت قانونی مشورہ اور مدد، عورتوں پر تشدد کے معاملات میں بھی۔", contact: "1099 پر کال کریں (مفت) · واٹس ایپ 0333-9085709" },
  },
  "pk-1799": {
    en: { organization: "Cybercrime helpline 1799 (NCCIA)", purpose: "Report online harassment, blackmail and other online crime.", contact: "Call 1799" },
    bn: { organization: "সাইবার অপরাধ হেল্পলাইন ১৭৯৯ (পাকিস্তান)", purpose: "অনলাইনে হয়রানি, ব্ল্যাকমেইল বা অন্য অনলাইন অপরাধ জানান।", contact: "১৭৯৯-এ কল করুন" },
    ur: { organization: "سائبر کرائم ہیلپ لائن 1799 (NCCIA)", purpose: "آن لائن ہراسانی، بلیک میلنگ اور دوسرے آن لائن جرائم کی شکایت کریں۔", contact: "1799 پر کال کریں" },
  },
  "pk-drf": {
    en: { organization: "Cyber Harassment Helpline (Digital Rights Foundation)", purpose: "Free, private help with online harassment: legal advice, online safety help and someone to talk to.", contact: "0800-39393 (free, 9am–5pm) · helpdesk@digitalrightsfoundation.pk" },
    bn: { organization: "সাইবার হয়রানি হেল্পলাইন (ডিজিটাল রাইটস ফাউন্ডেশন, পাকিস্তান)", purpose: "অনলাইন হয়রানিতে বিনা খরচে গোপন সাহায্য: আইনি পরামর্শ, অনলাইনে নিরাপদ থাকার সাহায্য আর কথা বলার মানুষ।", contact: "0800-39393 (বিনা খরচে, সকাল ৯টা–বিকেল ৫টা) · helpdesk@digitalrightsfoundation.pk" },
    ur: { organization: "سائبر ہراسانی ہیلپ لائن (ڈیجیٹل رائٹس فاؤنڈیشن)", purpose: "آن لائن ہراسانی میں مفت اور نجی مدد: قانونی مشورہ، آن لائن حفاظت میں مدد اور بات کرنے کے لیے کوئی۔", contact: "0800-39393 (مفت، صبح 9 سے شام 5) · helpdesk@digitalrightsfoundation.pk" },
  },
  "pk-1043": {
    en: { organization: "Punjab Women's Helpline 1043", purpose: "For women in Punjab facing harassment, violence or unfair treatment. Women answer the calls. Open 24 hours.", contact: "Call 1043 (free, 24 hours)" },
    bn: { organization: "পাঞ্জাব নারী হেল্পলাইন ১০৪৩ (পাকিস্তান)", purpose: "পাঞ্জাবের নারীদের জন্য, হয়রানি, সহিংসতা বা অন্যায় আচরণে। নারীরাই কল ধরেন। ২৪ ঘণ্টা খোলা।", contact: "১০৪৩-এ কল করুন (বিনা খরচে, ২৪ ঘণ্টা)" },
    ur: { organization: "پنجاب ویمن ہیلپ لائن 1043", purpose: "پنجاب کی عورتوں کے لیے، ہراسانی، تشدد یا ناانصافی میں۔ کال خواتین سنتی ہیں۔ 24 گھنٹے کھلی۔", contact: "1043 پر کال کریں (مفت، 24 گھنٹے)" },
  },
};