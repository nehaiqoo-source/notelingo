import type { SampleConsult, Turn, TurnRole } from './types';

function turns(sampleId: string, lines: [TurnRole, string][]): Turn[] {
  return lines.map(([role, text], i) => ({ id: `${sampleId}-${i}`, role, text }));
}

export const SAMPLE_CONSULTS: SampleConsult[] = [
  {
    id: 'us-hypertension',
    title: 'US · Hypertension follow-up (English)',
    regionId: 'us',
    consultLanguage: 'en-US',
    patientLanguage: 'en',
    turns: turns('us-hypertension', [
      ['doctor', 'Good morning Mr. Miller. How have you been since your last visit six weeks ago?'],
      ['patient', 'Pretty good, doctor. No headaches or dizziness. I have been taking amlodipine 5 milligrams every morning.'],
      ['doctor', 'Any side effects like swelling in your ankles or flushing?'],
      ['patient', 'No swelling. A little flushing the first week, but that went away.'],
      ['doctor', 'Your blood pressure today is 148 over 92. That is still above target. Let us increase amlodipine to 10 milligrams once daily in the morning.'],
      ['patient', 'Okay, 10 milligrams once a day.'],
      ['doctor', 'Keep salt low and walk 30 minutes five days a week. Check your blood pressure at home twice a week and come back in four weeks with those readings.'],
      ['patient', 'Sounds good, thank you doctor.'],
    ]),
  },
  {
    id: 'india-child-fever',
    title: 'India · Child fever (Hindi/Hinglish)',
    regionId: 'india',
    consultLanguage: 'hi-IN',
    patientLanguage: 'hi',
    turns: turns('india-child-fever', [
      ['doctor', 'Namaste, beta ko bukhar kab se hai?'],
      ['patient', 'Doctor ji, do din se bukhar hai. Raat ko 101 degree tha aur thodi khansi bhi hai.'],
      ['doctor', 'Khaana kha raha hai? Ulti ya dast nahi hue?'],
      ['patient', 'Khaana thoda kam kha raha hai. Ulti nahi hui, dast bhi nahi.'],
      ['doctor', 'Temperature aaj 101 Fahrenheit hai. Gala thoda lal hai. Bukhar aur khansi ke liye paracetamol syrup 250 mg, 5 ml, din mein teen baar, khane ke baad, teen din tak do.'],
      ['patient', 'Ji doctor, 5 ml teen baar.'],
      ['doctor', 'Paani zyada pilaiye. Agar bukhar 103 se upar jaye, saans lene mein dikkat ho ya sust ho jaye to turant dikhaiye. 48 ghante mein review karana.'],
      ['patient', 'Theek hai doctor ji, dhanyavaad.'],
    ]),
  },
  {
    id: 'brazil-sore-throat',
    title: 'Brasil · Dor de garganta (Português)',
    regionId: 'brazil',
    consultLanguage: 'pt-BR',
    patientLanguage: 'pt',
    turns: turns('brazil-sore-throat', [
      ['doctor', 'Boa tarde, Ana. O que está sentindo?'],
      ['patient', 'Doutor, estou com dor de garganta há três dias e febre de 38 graus desde ontem.'],
      ['doctor', 'Tem tosse, falta de ar ou dificuldade para engolir líquidos?'],
      ['patient', 'Tosse seca leve. Para engolir líquidos consigo, só dói um pouco.'],
      ['doctor', 'Na exame, a garganta está vermelha e há placas nas amígdalas. Vou prescrever amoxicilina 500 mg, uma cápsula a cada 8 horas, por 7 dias.'],
      ['patient', 'Entendi, uma cápsula a cada 8 horas por 7 dias.'],
      ['doctor', 'Faça gargarejo com água morna e sal três vezes ao dia, beba bastante líquido e tome dipirona 500 mg se a febre passar de 38 graus, até de 6 em 6 horas se precisar. Retorne em 7 dias ou antes se piorar.'],
      ['patient', 'Obrigada, doutor.'],
    ]),
  },
];
