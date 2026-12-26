// src/lib/labScript.js
//
// Dodo's words, as data, for every lab: the 80-second hook that opens the experiment, and the
// explanation that unlocks after the first run.
//
// The slot ships before the film exists: the script is written while the experiment is fresh, which
// is when it will be any good, and the page renders it as text with the timings. When the film
// arrives it goes in the same slot by filling videoUrl here, and nothing else changes.
//
// Two rules the hook keeps, both from the plan: it poses the question and does not answer it, and it
// never explains the method, because the measured effect of a walkthrough is that students then
// follow the walkthrough instead of the experiment. The explanation is the film allowed to answer,
// and it only exists after the first attempt.
//
// THE VOICE, set by the owner. Egyptian Arabic for the sentence, English for the scientific term,
// because that is how these students talk to each other: «بنستخدم الإنزايم», «هنكشف عن الإيدين
// سوليوشن». The app's chrome stays English; only Dodo speaks Arabic.
//
// WHAT SHE SAYS AND WHAT THE STUDENT READS ARE NOT THE SAME STRING. He has to recognise the written
// form in the paper, and the mark schemes write these terms in Latin letters: "active site",
// "denatured", "optimum temperature", "limiting factor", "light intensity", "iodine solution",
// "starch", "water bath". So a beat may carry `terms`: the Latin words the paper prints, listed
// under the Arabic line. She says «الأكتيف سايت»; the student reads "active site" beside it. The
// Latin terms are kept out of the Arabic sentence itself, because mixing the two scripts in one line
// makes the browser reorder it and the line stops reading as Arabic.
//
// SUPERSEDED, recorded so it is not quoted back: the plan's section 9 says "No 3D, no VR, no
// narration." The owner has since ruled that Dodo has a voice, in the register above, so that line
// no longer governs the films. The rest of section 9 stands.
//
// The first beat lands inside the two-second entry: the prediction tap hands over at 0 s, so the
// opening line is on screen as the slot appears rather than after a pause.

export const DODO_SCRIPTS = {
  enzyme_lab: {
    title: "ليه الإنزايم بيقف عند ٦٠ درجة",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-4s",
        line: "ووتر باث، تيست تيوب واحد، وستوب واتش. ده كل الإكسبيريمنت.",
        terms: ["water bath", "test tube", "stopwatch"],
      },
      {
        at: "4-18s",
        line: "هنحط ستارتش مع الإنزايم على ست تيمبراتشرز، ونقيس الوقت اللي الستارتش بياخده عشان يختفي. عشرة، عشرين، لحد ستين.",
        terms: ["starch", "enzyme", "temperature"],
      },
      {
        at: "18-32s",
        line: "قبل ما تبدأ، انت قلت توقعك. مش هقولك صح ولا غلط. ده اللي البنش معمول عشانه.",
      },
      {
        at: "32-52s",
        line: "خلّي عينك على حاجة واحدة. في الأول، كل ما التيمبراتشر تزيد، الوقت يقل. وبعدين، في نقطة، الحكاية بتتغير.",
        terms: ["temperature"],
      },
      {
        at: "52-68s",
        line: "هتلاقي قراية واحدة مش زي الباقي. ده مش غلط في التجربة، ده الإكسبيريمنت وهو صادق معاك.",
        terms: ["experiment"],
      },
      {
        at: "68-80s",
        line: "يلا، شغّلها، واقرا الستوب واتش بنفسك، وشوف توقعك هيعيش ولا لأ.",
        terms: ["stopwatch"],
      },
    ],
  },
  osmosis_lab: {
    title: "ليه البطاطس بتتقل وبتخف",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-4s",
        line: "بطاطس، ست أكواب سكروز، وميزان. ده كل الإكسبيريمنت.",
        terms: ["potato", "sucrose", "balance"],
      },
      {
        at: "4-18s",
        line: "هنقطّع البطاطس سيليندرز طولها ٢ سنتي، ونوزن كل واحد، ونسيبه ساعة في تركيز سكروز مختلف.",
        terms: ["cylinders", "2 cm", "sucrose concentration"],
      },
      {
        at: "18-32s",
        line: "انت قلت توقعك. مش هقولك صح ولا غلط.",
      },
      {
        at: "32-52s",
        line: "بص على الوزن. في كوب المية، البطاطس بتاخد مية ووزنها بيزيد. وفي السكروز المركّز، بتبيع مية ووزنها بيقل.",
        terms: ["water", "mass", "sucrose"],
      },
      {
        at: "52-68s",
        line: "وفي تركيز واحد في النص، الوزن مش بيتغير. ده اللي إحنا بندور عليه.",
        terms: ["concentration"],
      },
      {
        at: "68-80s",
        line: "يلا، شغّلها، واقرا الميزان بنفسك، وشوف توقعك هيعيش ولا لأ.",
        terms: ["balance"],
      },
    ],
  },
  food_tests_lab: {
    title: "ليه كل كاشف بيدي لون مختلف",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-4s",
        line: "أربع عيّنات، أربع كواشف، وشوية أنابيب. ده كل الإكسبيريمنت.",
        terms: ["samples", "reagents", "test tubes"],
      },
      {
        at: "4-18s",
        line: "هنختبر كل عيّنة على أربع حاجات: النشا، السكر المختزل، البروتين، والدهون. كل حاجة ليها كاشفها.",
        terms: ["starch", "reducing sugar", "protein", "lipid"],
      },
      {
        at: "18-32s",
        line: "انت قلت توقعك. مش هقولك صح ولا غلط.",
      },
      {
        at: "32-52s",
        line: "كل كاشف بيدّي لون مختلف لما يلاقي الحاجة اللي بيدور عليها. اللون هو الإجابة.",
        terms: ["colour"],
      },
      {
        at: "52-68s",
        line: "وفي كاشف واحد محتاج حمام مية سخن. لو نسيته، اللون مش هيطلع.",
        terms: ["water bath"],
      },
      {
        at: "68-80s",
        line: "يلا، اختبر، واقرا اللون بنفسك، وشوف توقعك هيعيش ولا لأ.",
        terms: ["colour"],
      },
    ],
  },
  transpiration_lab: {
    title: "ليه البابل بيسرع وبعدين يبطأ",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "التوب ده فيه هوا بيدخل ويطلع، وكل ما الهوا يزيد، المية اللي بتطلع من الورق تزيد.",
        terms: ["transpiration", "wind"],
      },
      {
        at: "8-24s",
        line: "الشوت ماسك مية في التوب، وكل مية بتطلع من الورق بتسحب وراها مية من التوب، والبابل بيتحرك.",
        terms: ["potometer", "water uptake", "air bubble"],
      },
      {
        at: "24-40s",
        line: "المسافة اللي البابل بيتحركها في خمس دقايق هي القياس بتاعنا، ومنها بنطلع الريت.",
        terms: ["distance", "rate"],
      },
      {
        at: "40-58s",
        line: "خمس دقايق، ونفس الشوت، ونفس الأوضة: الحرارة والرطوبة ثابتين. المتغير الوحيد هو سرعة الهوا.",
        terms: ["variable", "constant", "wind speed"],
      },
      {
        at: "58-72s",
        line: "هتشوف الجراف بيطلع، وعند سرعة عالية بينزل. النزلة دي مش غلطة، وده اللي هنشوفه بعدين.",
        terms: ["graph"],
      },
      {
        at: "72-80s",
        line: "يلا بينا نشغّل المروحة.",
        terms: ["fan"],
      },
    ],
  },
  photosynthesis_lab: {
    title: "ليه العد وقف ينزل",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-4s",
        line: "لامب، بيريكر فيه بوند ويد، وحاجة تعدّ بيها.",
        terms: ["lamp", "beaker", "pondweed"],
      },
      {
        at: "4-18s",
        line: "هنبعّد اللامب، عشرين سنتي في كل مرة، ونعد البابلز اللي بتطلع من النبات في تلات دقايق.",
        terms: ["lamp", "bubbles"],
      },
      {
        at: "18-30s",
        line: "انت قلت توقعك قبل ما نبدأ. مش هقولك صح ولا غلط.",
      },
      {
        at: "30-50s",
        line: "بص على العد لما اللامب يبعد. الأرقام بتنزل، وبعدين بتقف.",
        terms: ["lamp"],
      },
      {
        at: "50-68s",
        line: "في النقطة دي، حاجة تانية غير اللايت بقت هي اللي ماسكة الريت. الجراف بتاعك هو اللي هيوريك فين.",
        terms: ["light", "rate", "graph"],
      },
      {
        at: "68-80s",
        line: "حرّك اللامب. عدّ. وشوف توقعك هيعيش ولا لأ.",
        terms: ["lamp"],
      },
    ],
  },
  respiration_lab: {
    title: "ليه توب بيتغير لونه وتوب لأ",
    seconds: 80,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-10s",
        line: "قدامك توبين مقفولين، فيهم نفس البذور ونفس الإنديكاتور. واحد بس فيهم هيتغير لونه.",
        terms: ["indicator", "seeds"],
      },
      {
        at: "10-28s",
        line: "البذور عايشة، وكل حاجة عايشة بتتنفس. التنفس بيطلع كاربون دايوكسايد، والغاز ده هو اللي بيعمل حاجة في الإنديكاتور.",
        terms: ["respiration", "carbon dioxide"],
      },
      {
        at: "28-46s",
        line: "والتاني فيه نفس البذور بس مسلوقة، يعني ميتة. مش بتتنفس، فمفيش كاربون دايوكسايد.",
        terms: ["boiled seeds", "control"],
      },
      {
        at: "46-64s",
        line: "فلو التوب الأول اتغيّر والتاني لأ، يبقى اللي غيّره هو البذور الحية، مش الإنديكاتور ولا الهوا.",
        terms: ["control", "variable"],
      },
      {
        at: "64-80s",
        line: "تعالى نقرا اللون كل عشر دقايق ونشوف هو بيوصل لفين.",
        terms: ["colour"],
      },
    ],
  },
};

export function scriptFor(labKey) {
  return DODO_SCRIPTS[labKey] ?? null;
}

// The second film: the explanation, which is a different job from the hook.
//
// The hook poses the question and refuses to answer it, because it plays before the bench. The
// explanation answers it, and it is only worth anything once the student has his own readings in
// front of him, so the slot does not exist before the first run. Same slot, same skip rule: the
// explanation is never a gate on the question either.
//
// DRAFT. Every line below was written by the agent that built the page, not by a teacher, and the
// enzyme explanation goes into the same review list as the rest of that lab's answers
// (docs/experiment-enzyme-temperature-review.md holds the rule). The owner reads it himself.
export const DODO_EXPLANATIONS = {
  enzyme_lab: {
    title: "ليه الوقت وقف ينزل",
    seconds: 95,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "انت شغّلت الووتر باث على ست تيمبراتشرز. تعالَ نشوف الجدول بتاعك بيقول إيه.",
        terms: ["water bath", "temperature"],
      },
      {
        at: "8-26s",
        line: "من عشرة لأربعين، كل عشرة درجات كانوا بيوفّروا وقت أقل. الإنزايم والستارتش بقوا يقابلوا بعض أكتر، فالإيدين سوليوشن بقى يوضّح أسرع.",
        terms: ["enzyme", "starch", "iodine solution"],
      },
      {
        at: "26-44s",
        line: "أربعين كان أقل وقت. ده الأوبتيمم: التيمبراتشر اللي الإنزايم بيشتغل فيها بأسرع ما يمكن.",
        terms: ["optimum temperature", "enzyme"],
      },
      {
        at: "44-66s",
        line: "بعد كده الأكتيف سايت غيّر شكله، فالستارتش مابقاش يدخل فيه. مفيش حاجة بتتكسر، والإيدين سوليوشن بيفضل أزرق مهما استنيت. ده اسمه ديناتشريشن، ولو برّدت تاني مش بيرجع.",
        terms: ["active site", "starch", "iodine solution", "denaturation"],
      },
      {
        at: "66-82s",
        line: "وعشان كده الووتر باث فيها ثرموستات: التيمبراتشر هي الحاجة اللي بتغيّرها، فلازم تكون هي الحاجة اللي ماسكها ثابتة.",
        terms: ["water bath", "thermostat", "temperature"],
      },
      {
        at: "82-95s",
        line: "في الورقة، دي درجة على الترند ودرجة على إنك تقول إن الإنزايم اتديناتشرد فوق الأوبتيمم.",
        terms: ["trend", "denatured", "optimum"],
      },
    ],
  },
  osmosis_lab: {
    title: "ليه الوزن اتغير",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "الوزن زاد في الأكواب الضعيفة وقل في المركّزة. خلينا نشوف ليه.",
        terms: ["mass"],
      },
      {
        at: "8-30s",
        line: "في الكوب اللي فيه مية أو سكروز خفيف، المية برة البطاطس أكتر من جواها، فالمية بتدخل بالخاصية الأسموزية، فالوزن بيزيد.",
        terms: ["osmosis", "water potential"],
      },
      {
        at: "30-50s",
        line: "وفي السكروز المركّز، العكس: المية جوه البطاطس أكتر، فبتخرج، والخلية بتفقد التورجور وبتصغر، فالوزن بيقل.",
        terms: ["water potential", "turgor"],
      },
      {
        at: "50-70s",
        line: "التركيز اللي الوزن فيه مابقاش بيتغير هو نقطة التعادل: جوه البطاطس بقى نفس water potential بتاع المحلول. في التجربة دي حوالي ٠.٢٥ مولر.",
        terms: ["water potential", "isotonic point", "mol/dm3"],
      },
      {
        at: "70-90s",
        line: "في الورقة، درجة على إنك تحسب النسبة المئوية للتغير، ودرجة على إنك تقرا نقطة التعادل من الجراف، ودرجة على إنك تقول إن المية اتحركت بالخاصية الأسموزية من higher للـ lower water potential.",
        terms: ["percentage change", "isotonic point", "osmosis", "water potential"],
      },
    ],
  },
  food_tests_lab: {
    title: "كل لون معناه إيه",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "كل لون شفته معناه حاجة. خلينا نمشي عليهم واحد واحد.",
        terms: ["colour"],
      },
      {
        at: "8-24s",
        line: "الإيدين سوليوشن لونه بني-أصفر، وبيدي أزرق-أسود مع النشا. لو مفيش نشا، بيفضل زي ما هو.",
        terms: ["iodine solution", "starch", "blue-black"],
      },
      {
        at: "24-40s",
        line: "البينيديكت أزرق، ومع الحرارة بيدي أخضر أو أصفر أو برتقالي أو أحمر طوبي، حسب كمية السكر المختزل. لو مفيش، بيفضل أزرق.",
        terms: ["Benedict's solution", "reducing sugar", "brick-red"],
      },
      {
        at: "40-56s",
        line: "البيوريت أزرق وبيدي بنفسجي مع البروتين. والإيثانول صافي وبيدي مستحلب لبني مع الدهون.",
        terms: ["Biuret solution", "protein", "ethanol", "emulsion", "lipid"],
      },
      {
        at: "56-74s",
        line: "وعشان كده اللون اللي قبل التفاعل مهم زي اللي بعده: هو اللي بيقولك الكاشف شغال. وبنحط معاهم عيّنة مية مقطّرة لوحدها، من غير أي أكل، فالكاشف بيدي لونه هو وبس. ده الكنترول، وده اللي بيوريك إن اللون اللي شفته على العيّنة جاي من العيّنة.",
        terms: ["control", "distilled water", "reagent"],
      },
      {
        at: "74-90s",
        line: "في الورقة، الدرجة على اسم الكاشف، ودرجة على اللونين، ودرجة على الاستنتاج. مش لون لوحده.",
        terms: ["reagent", "colour", "conclusion"],
      },
    ],
  },
  transpiration_lab: {
    title: "ليه البابل بيسرع وبعدين يبطأ",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-10s",
        line: "الجراف طلع من الأول، وبعدين نزل عند آخر نقطة. السؤال بقى: ليه؟",
        terms: ["graph"],
      },
      {
        at: "10-30s",
        line: "كل ما الهوا يزيد، المية اللي بتطلع من الورق تزيد، فالشوت بيسحب مية أسرع من التوب، والبابل بيتحرك مسافة أكبر.",
        terms: ["wind speed", "transpiration", "water uptake"],
      },
      {
        at: "30-52s",
        line: "بس عند سرعة عالية جداً، الشوت بيخسر مية أسرع من اللي يقدر يجيبها، فالستوماتا بتقفل، والفقدان بيقل تاني.",
        terms: ["stomata", "water loss"],
      },
      {
        at: "52-72s",
        line: "ده معنى إن الريت ليه ماكسيمم: الهوا مش بيزوّد الترانسبيريشن على طول، فيه نقطة بعدها بيقل.",
        terms: ["rate", "maximum"],
      },
      {
        at: "72-90s",
        line: "وفي الورقة، لو لقيت نقطة مش ماشية مع الترند، متشيلهاش غير لما تلاقي سبب. النقطة الأخيرة سببها موجود، فهي بتتحسب.",
        terms: ["anomalous result"],
      },
    ],
  },
  respiration_lab: {
    title: "اللون اللي بيقول الحقيقة",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-12s",
        line: "التوب الأول مشي من البنفسجي للأحمر للبرتقالي للأصفر. التاني فضل بنفسجي زي ما هو.",
        terms: ["purple", "yellow", "indicator"],
      },
      {
        at: "12-32s",
        line: "الإنديكاتور بيتحرك ناحية الأصفر لما الكاربون دايوكسايد يزيد، فالتغيير ده معناه إن فيه تنفس بيحصل جوه التوب.",
        terms: ["carbon dioxide", "respiration"],
      },
      {
        at: "32-52s",
        line: "والتوب التاني هو الكنترول: نفس البذور بس مسلوقة. لو كان الإنديكاتور هو اللي بيتغير لوحده، كان الاتنين اتغيروا.",
        terms: ["control", "boiled seeds"],
      },
      {
        at: "52-72s",
        line: "وفي الورقة، الكنترول ده بيساوي درجات. لو شلت التوب التاني، اللون اللي في الأول مابقاش يثبت حاجة.",
        terms: ["control"],
      },
      {
        at: "72-90s",
        line: "وخد بالك: التنفس بيحصل طول الوقت، في الضلمة وفي النور. النبات بيعمل الاتنين، تنفس وبيوسينثيسيس، بس التنفس مبيوقفش.",
        terms: ["respiration", "photosynthesis"],
      },
    ],
  },
  photosynthesis_lab: {
    title: "ليه العد وقف ينزل",
    seconds: 90,
    videoUrl: null,
    youtubeUrl: null,
    youtubeLabel: "Watch the real bench on YouTube",
    beats: [
      {
        at: "0-8s",
        line: "العد بتاعك نزل لما اللامب بعد، وبعدين وقف ينزل. الجزء التاني ده هو المهم.",
        terms: ["lamp"],
      },
      {
        at: "8-30s",
        line: "كل ما اللامب يبعد، اللايت اللي بيوصل للبوند ويد يقل، فالفوتوسينثيسيس يقل، فالبابلز في التلات دقايق تقل. ده الجزء اللي نازل في الجراف.",
        terms: ["lamp", "light", "pondweed", "photosynthesis", "bubbles", "graph"],
      },
      {
        at: "30-52s",
        line: "عند النقطة اللي العد وقف فيها، اللايت مابقاش هو الحاجة الناقصة. حاجة تانية كانت ماسكة الريت: الكاربون دايوكسايد، أو التيمبراتشر بتاعة المية.",
        terms: ["light", "rate", "carbon dioxide", "temperature"],
      },
      {
        at: "52-72s",
        line: "ده معنى الليميتينج فاكتور. الحاجة الناقصة هي اللي بتحدد الريت، ولو زوّدت أي حاجة تانية مش هيتغير حاجة لحد ما تحلّها.",
        terms: ["limiting factor", "rate"],
      },
      {
        at: "72-90s",
        line: "الجراف بتاعك هو الدليل: البلاتوه هو بالظبط النقطة اللي اللايت بطل فيها يكون هو الليميت.",
        terms: ["graph", "plateau", "light", "limiting factor"],
      },
    ],
  },
};

export function explanationFor(labKey) {
  return DODO_EXPLANATIONS[labKey] ?? null;
}

// The explanation slot exists only after the first attempt.
export function explanationVisible(labKey, { ran = false } = {}) {
  return Boolean(explanationFor(labKey)) && Boolean(ran);
}

// Which lines the transcript shows.
//
// With a film in the slot, the film itself carries the whole script, so the transcript does too:
// hiding the words of a film the student may simply watch would make the page worse for a deaf
// student than for everyone else. With no film yet, the script is the hook and the hook rule
// applies unchanged: the opening line only, until the first run.
export function transcriptBeats(script, { hasFilm = false, unlocked = false } = {}) {
  if (!script) return [];
  if (hasFilm || unlocked) return script.beats;
  return script.beats.slice(0, 1);
}

// Which lines of the script a student may see in the stills-only body of the slot. Before the first
// run this is the hook's opening line and nothing else: the hook poses the question, and a hook that
// can be read in full before the bench is not a hook. After the first run the whole script is
// available.
export function visibleBeats(script, { unlocked = false, open = false } = {}) {
  if (!script) return [];
  // Locked is locked: "open" is the student's own toggle and it only exists once the run has happened,
  // so it must not be able to unlock the script.
  if (!unlocked) return script.beats.slice(0, 1);
  return open ? script.beats : [];
}
