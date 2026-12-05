/* ==========================================================
   VAGAS DO PORTFÓLIO
   ----------------------------------------------------------
   Para colocar um vídeo novo numa vaga:
   1. Salve o .mp4 em  /media/  (vertical 9:16, de preferência até ~15 MB)
   2. (opcional) salve uma capa .jpg em /media/
   3. Preencha  src  e  poster  da vaga abaixo, e troque o título/tags.
   Se o vídeo não for vertical, adicione  ratio: '4/3'  (ou '16/9') para o card respeitar o enquadramento.
   Se  src  ficar vazio ("") a vaga aparece como "reservada".
   Para ter mais vagas, copie um bloco { ... }, e cole no fim da lista.
   ========================================================== */
export const PROJECTS = [
  { title: { pt: 'The First Test of Higher Price', en: 'The First Test of Higher Price' }, tags: ['Legendas', 'Motion', 'Ritmo'], src: 'media/higherprice.mp4', poster: 'media/higherprice.jpg', ratio: '4/3' },
  { title: { pt: 'Get Rich or Die Trying', en: 'Get Rich or Die Trying' }, tags: ['Legendas', 'Ritmo'], src: 'media/getrichordietrying.mp4', poster: 'media/getrichordietrying.jpg', ratio: '4/3' },
  { title: { pt: 'Projeto 03', en: 'Project 03' }, tags: ['Shorts', 'Legendas'],      src: '', poster: '' },
  { title: { pt: 'Projeto 04', en: 'Project 04' }, tags: ['TikTok', 'Som'],           src: '', poster: '' },
  { title: { pt: 'Projeto 05', en: 'Project 05' }, tags: ['Reels', 'Motion'],         src: '', poster: '' },
  { title: { pt: 'Projeto 06', en: 'Project 06' }, tags: ['Shorts', 'Color'],         src: '', poster: '' },
  { title: { pt: 'Projeto 07', en: 'Project 07' }, tags: ['TikTok', 'Storytelling'],  src: '', poster: '' },
];
