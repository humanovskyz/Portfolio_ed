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
  { title: { pt: 'Novo projeto', en: 'New project' }, tags: ['Em breve'], src: '', poster: '' },
];

/* ==========================================================
   VÍDEOS LONGOS (seção Serviços)
   Quando o vídeo do 2001 estiver pronto: salve em /media/, preencha src e poster.
   Vazio = aparece como "Vaga reservada".
   ========================================================== */
export const LONGFORM = [
  { title: { pt: 'Vídeo longo', en: 'Long-form video' }, src: '', poster: '', ratio: '16/9' },
];

/* ==========================================================
   REEL (botão "Assistir reel" no topo). Vazio = o botão não aparece.
   Quando tiver o reel pronto (20–30s), salve em /media/ e preencha src.
   ========================================================== */
export const REEL = { src: '', poster: '' };

/* ==========================================================
   VÍDEOS DENTRO DA TURBINA 3D (topo do site)
   Clipes curtos, sem áudio, pequenos (~240x372, até ~300 KB cada).
   Troque pelos seus melhores trechos quando quiser.
   ========================================================== */
export const HERO_TEXTURES = ['media/tex-1.mp4', 'media/tex-2.mp4'];
