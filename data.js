/* ============================================================
   صنايعي — أقسام الموقع والمناطق
   عشان تضيف حرفة جديدة: زوّد سطر هنا، وبس.
   ============================================================ */
window.SAN_CATEGORIES = [
  { slug: "build",  name: "بناء وتشطيب" },
  { slug: "metal",  name: "حدايد ومعادن" },
  { slug: "cars",   name: "سيارات" },
  { slug: "home",   name: "خدمات منزلية" }
];

window.SAN_TRADES = [
  { slug:"najjar",   name:"نجار",              icon:"🪚", cat:"build", blurb:"موبيليا، أبواب، مطابخ، صيانة خشب" },
  { slug:"sabak",    name:"سباك",              icon:"🚰", cat:"build", blurb:"تسليك، تركيب أدوات صحية، سخانات" },
  { slug:"kahraba",  name:"كهربائي",           icon:"💡", cat:"build", blurb:"تأسيس، إصلاح، لوحات كهربا" },
  { slug:"naqash",   name:"نقاش",              icon:"🎨", cat:"build", blurb:"دهانات، ورق حائط، ديكور" },
  { slug:"mahara",   name:"محارة وجبس",        icon:"🧱", cat:"build", blurb:"محارة، لياسة، بياض" },
  { slug:"balat",    name:"بلاط وسيراميك",     icon:"🔲", cat:"build", blurb:"سيراميك، بورسلين، رخام أرضيات" },
  { slug:"gibs",     name:"جبس بورد",          icon:"🪵", cat:"build", blurb:"أسقف وحوائط جبس بورد" },
  { slug:"rukhama",  name:"رخام وجرانيت",      icon:"🪨", cat:"build", blurb:"مطابخ، أرضيات، سلالم" },
  { slug:"alumetal", name:"ألوميتال",          icon:"🪟", cat:"build", blurb:"شبابيك، أبواب، حمايات" },
  { slug:"muqawil",  name:"مقاولات وبناء",     icon:"🏗️", cat:"build", blurb:"تشطيب كامل، بناء، ترميم" },

  { slug:"haddad",   name:"حداد",              icon:"⚒️", cat:"metal", blurb:"أبواب حديد، بلكونات، حمايات" },
  { slug:"laham",    name:"لحام",              icon:"🔥", cat:"metal", blurb:"لحام حديد واستانلس" },
  { slug:"serag",    name:"سراج وأقفاص",       icon:"🧰", cat:"metal", blurb:"أقفاص حديد، بوابات، صيانة" },

  { slug:"mekaniki", name:"ميكانيكي سيارات",   icon:"🔧", cat:"cars", blurb:"صيانة وإصلاح موتور وعفشة" },
  { slug:"kahraba-car", name:"كهربائي سيارات", icon:"🔌", cat:"cars", blurb:"بطاريات، دينامو، أعطال كهربا" },
  { slug:"samkari",  name:"سمكري",             icon:"🚗", cat:"cars", blurb:"سمكرة ودهان سيارات" },
  { slug:"takyif-car", name:"تكييف سيارات",    icon:"❄️", cat:"cars", blurb:"شحن وصيانة تكييف عربيات" },

  { slug:"takyif",   name:"تكييف وتبريد",      icon:"🌬️", cat:"home", blurb:"تركيب وصيانة تكييفات وثلاجات" },
  { slug:"ahziza",   name:"أجهزة كهربائية",    icon:"📺", cat:"home", blurb:"بوتاجاز، غسالة أطباق، تلاجة" },
  { slug:"ghasalat", name:"صيانة غسالات",      icon:"🌀", cat:"home", blurb:"غسالات أوتوماتيك ونص أوتوماتيك" },
  { slug:"hasharat", name:"مكافحة حشرات",      icon:"🐜", cat:"home", blurb:"رش ومكافحة حشرات وقوارض" },
  { slug:"tanzif",   name:"تنظيف منازل",       icon:"🧽", cat:"home", blurb:"تنظيف شقق وفلل ومجالس" },
  { slug:"naql",     name:"نقل أثاث",          icon:"🚚", cat:"home", blurb:"نقل وتركيب وفك أثاث" },
  { slug:"stayer",   name:"ستائر ومفروشات",    icon:"🪡", cat:"home", blurb:"ستائر، تفصيل، تركيب" },
  { slug:"tanjid",   name:"تنجيد",             icon:"🛋️", cat:"home", blurb:"تنجيد كنب ومراتب وكراسي" },
  { slug:"kamera",   name:"كاميرات ودش",       icon:"📡", cat:"home", blurb:"كاميرات مراقبة، دش، إنتركم" },
  { slug:"mobiles",  name:"صيانة موبايلات",    icon:"📱", cat:"home", blurb:"شاشات، بطاريات، سوفت وير" },
  { slug:"hada2iq",  name:"حدائق وتنسيق",      icon:"🌳", cat:"home", blurb:"تنسيق حدائق، شبكات ري" }
];

window.SAN_AREAS = [
  { gov:"القاهرة", list:["مدينة نصر","مصر الجديدة","النزهة","عين شمس","المطرية","الزيتون","حدائق القبة","العباسية","شبرا مصر","روض الفرج","الساحل","الزاوية الحمراء","الشرابية","السيدة زينب","مصر القديمة","الخليفة","المقطم","وسط البلد","جاردن سيتي","المعادي","حدائق المعادي","دار السلام","حلوان","المعصرة","طرة","التبين","15 مايو","القاهرة الجديدة","مدينتي","الرحاب","الشروق","بدر","النهضة"] },
  { gov:"الجيزة", list:["الدقي","المهندسين","العجوزة","إمبابة","الوراق","بولاق الدكرور","فيصل","الهرم","الطالبية","العمرانية","الشيخ زايد","6 أكتوبر","حدائق أكتوبر","أبو رواش","الحوامدية","البدرشين","الصف","أطفيح"] },
  { gov:"القليوبية", list:["شبرا الخيمة","العبور","القناطر الخيرية","بنها","قليوب","الخانكة"] }
];

window.SAN_FLAT_AREAS = window.SAN_AREAS.reduce(function(a,g){ return a.concat(g.list); }, []);
