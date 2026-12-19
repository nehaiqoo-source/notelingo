import type { SampleTranscript, Turn } from './types';

function turns(sampleId: string, lines: [string, string][]): Turn[] {
  return lines.map(([speaker, text], i) => ({ id: `${sampleId}-${i}`, speaker, text }));
}

export const SAMPLE_CONSULTS: SampleTranscript[] = [
  {
    id: 'en-product-meeting',
    title: 'Team meeting · Product launch (English)',
    turns: turns('en-product-meeting', [
      ['Priya', 'Thanks everyone for joining. Today we need to lock the launch plan for our new app.'],
      ['Arjun', 'Beta feedback is mostly positive. Most users liked the quick setup, but a few hit a bug during onboarding.'],
      ['Priya', 'Okay. Are we still comfortable launching on December 28?'],
      ['Arjun', 'Yes, December 28 works for engineering as long as the onboarding bug is fixed before then.'],
      ['Priya', 'Great, so we are deciding to launch on December 28. Also, we agreed to keep the first month free for early users.'],
      ['Arjun', 'For the bug, I will fix the onboarding issue by Friday.'],
      ['Priya', 'Perfect. I will finalize the pricing page copy by Tuesday.'],
      ['Arjun', 'One open question: who owns the pricing page design? We should confirm that in the next meeting.'],
    ]),
  },
  {
    id: 'hi-client-call',
    title: 'Client call · Website redesign (Hindi/Hinglish)',
    turns: turns('hi-client-call', [
      ['Rahul', 'Namaste Meera ji. Aaj hum website redesign ka scope aur timeline discuss karenge.'],
      ['Meera', 'Haan Rahul, humara budget do lakh rupees hai aur deadline teen hafte hai.'],
      ['Rahul', 'Theek hai. Hum pehle homepage redesign karenge, uske baad product pages.'],
      ['Meera', 'Sahi hai. Homepage pe hero section aur pricing section sabse important hai.'],
      ['Rahul', 'Decision ye hai ki pehle homepage redesign hoga, aur launch teen hafte mein hoga.'],
      ['Meera', 'Main aapko logo files aur brand colors kal tak bhej dungi.'],
      ['Rahul', 'Aur main Friday tak homepage ke mockups share kar dunga.'],
      ['Meera', 'Ek sawaal hai: payment terms kya honge? Advance kitna dena hoga?'],
    ]),
  },
  {
    id: 'pt-lecture',
    title: 'Aula · Introdução à Inteligência Artificial (Português)',
    turns: turns('pt-lecture', [
      ['Professor', 'Boa tarde. Hoje vamos entender o que é inteligência artificial e por que ela está em todo lugar.'],
      ['Aluna', 'Professor, inteligência artificial é o mesmo que machine learning?'],
      ['Professor', 'Boa pergunta. Inteligência artificial é o campo geral: sistemas que realizam tarefas que exigiriam inteligência humana.'],
      ['Professor', 'Machine learning é uma parte da IA em que o sistema aprende com dados, em vez de seguir apenas regras programadas.'],
      ['Aluna', 'E deep learning?'],
      ['Professor', 'Deep learning usa redes neurais com muitas camadas. Um exemplo prático é o filtro de spam do e-mail, que aprende a reconhecer mensagens suspeitas.'],
      ['Professor', 'Então guardem: IA é o campo, machine learning é aprender com dados e deep learning é aprender com redes neurais profundas.'],
      ['Professor', 'Para a prova, pensem em um exemplo do dia a dia em que a IA toma uma decisão por vocês.'],
    ]),
  },
];
