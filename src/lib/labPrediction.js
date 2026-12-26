// src/lib/labPrediction.js
//
// The first beat of every lab: one multiple-choice prediction, three options, one tap.
//
// The owner's ruling on it, after using the first build: a fifteen-second countdown was too long for
// a single unmarked tap. It is one question and three options, and the whole beat is the tap, about
// two seconds. So there is no clock here and nothing to wait for: the component advances on the tap
// and offers a way past it, and nothing on the page is gated by the answer.
//
// The rule that matters most is the one about being wrong: a student's very first act in a lab is a
// guess, and a guess that is marked wrong opens the lab on a failure. So nothing here says whether
// he was right until the run is over. isPredictionRight() exists for the results screen and for
// nothing else, and the component never calls it while the lab is running.
//
// The question is in Dodo's voice, which is the product's voice in the lab: Egyptian Arabic with the
// scientific term left in English, because that is the word the student meets in the paper.
//
// Pure on purpose (no React), so the wording and the answer can be checked without a browser.

export const PREDICTION_OPTIONS = 3;

const PREDICTIONS = {
  enzyme_lab: {
    question: "من ١٠ لـ ٦٠ درجة، وقت اختفاء الستارتش هيحصل فيه إيه؟",
    options: ["هيفضل يقل", "هيقل وبعدين يزيد", "هيفضل يزيد"],
    answerIndex: 1,
    // Said at the end, in the student's own terms, once the graph is on screen.
    revealed: "الوقت قل لحد ٤٠ درجة وبعدين زاد، لأن الإنزايم بيفقد شكله.",
  },
  osmosis_lab: {
    question: "لو حطّينا شريحة بطاطس في محلول سكروز مركّز، وزنها هيحصل فيه إيه؟",
    options: ["هيزيد", "هيقل", "هيفضل زي ما هو"],
    answerIndex: 1,
    revealed: "الوزن قل، لأن المية خرجت من البطاطس بالخاصية الأسموزية.",
  },
  food_tests_lab: {
    question: "لو عيّنة فيها بروتين، محلول البيوريت هيطلع لون إيه؟",
    options: ["بنفسجي", "أزرق", "أزرق-أسود"],
    answerIndex: 0,
    revealed: "البيوريت بيدي بنفسجي مع البروتين، وبيفضل أزرق لو مفيش بروتين.",
  },
  transpiration_lab: {
    question: "لو زوّدنا سرعة الهوا من صفر لخمسين، البابل في التوب هيتحرك إزاي؟",
    options: ["هيتحرك أسرع على طول", "هيتحرك أسرع وبعدين يبطأ", "مش هيتأثر بسرعة الهوا"],
    answerIndex: 1,
    revealed: "البابل بيتحرك أسرع لحد نقطة معينة، وبعد كده بيبطأ، لأن الشوت بيخسر مية أسرع من اللي يقدر يعوّضها فبيقفل الستوماتا.",
  },
  respiration_lab: {
    question: "التوب اللي فيه بذور حية مقفول مع إنديكاتور. بعد تلاتين دقيقة لونه هيبقى إيه؟",
    options: ["هيفضل زي ما هو", "هيبقى أصفر", "هيبقى أزرق"],
    answerIndex: 1,
    revealed: "البذور الحية بتتنفس وبتطلع كاربون دايوكسايد، فالإنديكاتور بيتحرك ناحية الأصفر. البذور المسلوقة مابتتنفسش، فالتوب بتاعها بيفضل زي ما هو.",
  },
  photosynthesis_lab: {
    question: "كل ما اللامب يبعد، عدد البابلز في الدقيقة هيحصل فيه إيه؟",
    options: ["هيفضل يقل", "هيقل وبعدين يثبت", "هيفضل يزيد"],
    answerIndex: 1,
    revealed: "العد نزل وبعدين وقف، لأن اللايت بطل يكون هو الليميتينج فاكتور.",
  },
};

export function predictionFor(labKey) {
  return PREDICTIONS[labKey] ?? null;
}

// The results screen is the only caller. Nothing in the running lab asks this question.
export function isPredictionRight(labKey, choiceIndex) {
  const prediction = predictionFor(labKey);
  if (!prediction || !Number.isInteger(choiceIndex)) return null;
  return choiceIndex === prediction.answerIndex;
}

// What the results screen says about a prediction, in one line, whatever the student chose.
export function predictionLine(labKey, choiceIndex) {
  const prediction = predictionFor(labKey);
  if (!prediction) return "";
  const right = isPredictionRight(labKey, choiceIndex);
  if (right === null) return prediction.revealed;
  return right ? `توقعك كان صح. ${prediction.revealed}` : `توقعك مكانش كده. ${prediction.revealed}`;
}
