import type { SampleTranscript, Turn } from './types';

function turns(sampleId: string, lines: string[]): Turn[] {
  return lines.map((text, i) => ({ id: `${sampleId}-${i}`, text }));
}

export const SAMPLE_CONSULTS: SampleTranscript[] = [
  {
    id: 'en-product-meeting',
    title: 'Team meeting · Product launch (English)',
    turns: turns('en-product-meeting', [
      'Hi everyone, Priya here. Thanks for joining. Today we need to lock the launch plan for our new app.',
      'This is Arjun. Beta feedback is mostly positive — most users liked the quick setup, but a few hit a bug during onboarding.',
      'Okay. Are we still comfortable launching on December 28?',
      'Yes, December 28 works for engineering as long as the onboarding bug is fixed before then.',
      'Great, so we are deciding to launch on December 28. Also, we agreed to keep the first month free for early users.',
      'For the bug, I will fix the onboarding issue by Friday. Arjun.',
      'Perfect. I will finalize the pricing page copy by Tuesday. Priya.',
      'One open question: who owns the pricing page design? We should confirm that in the next meeting.',
    ]),
  },
  {
    id: 'hi-client-call',
    title: 'Client call · Website redesign (Hindi/Hinglish)',
    turns: turns('hi-client-call', [
      'Namaste Meera ji, Rahul bol raha hoon. Aaj hum website redesign ka scope aur timeline discuss karenge.',
      'Haan Rahul, humara budget do lakh rupees hai aur deadline teen hafte hai. Main Meera hoon.',
      'Theek hai. Hum pehle homepage redesign karenge, uske baad product pages.',
      'Sahi hai. Homepage pe hero section aur pricing section sabse important hai.',
      'Decision ye hai ki pehle homepage redesign hoga, aur launch teen hafte mein hoga.',
      'Main Meera, aapko logo files aur brand colors kal tak bhej dungi.',
      'Aur main Rahul, Friday tak homepage ke mockups share kar dunga.',
      'Ek sawaal hai: payment terms kya honge? Advance kitna dena hoga?',
    ]),
  },
  {
    id: 'pt-lecture',
    title: 'Aula · Introdução à Inteligência Artificial (Português)',
    turns: turns('pt-lecture', [
      'Boa tarde, aqui é o professor. Hoje vamos entender o que é inteligência artificial e por que ela está em todo lugar.',
      'Professor, inteligência artificial é o mesmo que machine learning? Aqui é a aluna.',
      'Boa pergunta. Inteligência artificial é o campo geral: sistemas que realizam tarefas que exigiriam inteligência humana.',
      'Machine learning é uma parte da IA em que o sistema aprende com dados, em vez de seguir apenas regras programadas.',
      'E deep learning?',
      'Deep learning usa redes neurais com muitas camadas. Um exemplo prático é o filtro de spam do e-mail, que aprende a reconhecer mensagens suspeitas.',
      'Então guardem: IA é o campo, machine learning é aprender com dados e deep learning é aprender com redes neurais profundas.',
      'Para a prova, pensem em um exemplo do dia a dia em que a IA toma uma decisão por vocês.',
    ]),
  },
];
