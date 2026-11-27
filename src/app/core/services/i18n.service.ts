import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ApiService, SiteTextOverrides } from './api.service';

export type Lang = 'es' | 'en' | 'pt';
export type TextPage = 'site' | 'accessibility' | 'home' | 'catalog' | 'about' | 'appointments' | 'contact' | 'privacy' | 'cart' | 'admin' | 'atelier';
export interface EditableText { key: string; page: TextPage; }
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'es', label: 'Español', short: 'ES' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'pt', label: 'Português', short: 'PT' }
];

/** Textos del sitio: clave → [español, inglés, portugués]. */
const D: Record<string, [string, string, string]> = {
  // navegación y cabecera
  'nav.home': ['Inicio', 'Home', 'Início'],
  'nav.catalog': ['Catálogo', 'Catalog', 'Catálogo'],
  'nav.atelier': ['Probador Virtual', 'Virtual Fitting Room', 'Provador Virtual'],
  'nav.about': ['Nosotros', 'About us', 'Sobre nós'],
  'nav.contact': ['Contacto', 'Contact', 'Contato'],
  'cta.book': ['Reservar cita', 'Book appointment', 'Agendar horário'],
  'skip': ['Saltar al contenido', 'Skip to content', 'Pular para o conteúdo'],
  'aria.home': ['Maison Dalla, inicio', 'Maison Dalla, home', 'Maison Dalla, início'],
  'aria.search': ['Buscar productos', 'Search products', 'Buscar produtos'],
  'aria.cart': ['Bolsa de compras', 'Shopping bag', 'Sacola de compras'],
  'aria.items': ['artículos', 'items', 'itens'],
  'aria.menu': ['Abrir menú', 'Open menu', 'Abrir menu'],
  'aria.lang': ['Cambiar idioma', 'Change language', 'Mudar idioma'],
  'aria.a11y': ['Opciones de accesibilidad', 'Accessibility options', 'Opções de acessibilidade'],
  'aria.theme.light': ['Cambiar a modo claro', 'Switch to light mode', 'Mudar para o modo claro'],
  'aria.theme.dark': ['Cambiar a modo oscuro', 'Switch to dark mode', 'Mudar para o modo escuro'],
  'theme.on.light': ['Modo claro activado', 'Light mode on', 'Modo claro ativado'],
  'theme.on.dark': ['Modo oscuro activado', 'Dark mode on', 'Modo escuro ativado'],
  'lang.on': ['Idioma: {lang}', 'Language: {lang}', 'Idioma: {lang}'],
  // pie de página
  'footer.tag': ['Diseño exclusivo · Confección a medida · Panamá', 'Exclusive design · Made to measure · Panama', 'Design exclusivo · Sob medida · Panamá'],
  'footer.contact': ['Contacto', 'Contact', 'Contato'],
  'footer.private': ['Citas privadas', 'Private appointments', 'Horários privados'],
  'footer.admin': ['Administración', 'Administration', 'Administração'],
  'footer.note': ['© {year} Maison DALLA. Pedidos, citas y consultas se registran en el sistema; los pagos se coordinan manualmente.', '© {year} Maison DALLA. Orders, appointments and inquiries are recorded in the system; payments are coordinated manually.', '© {year} Maison DALLA. Pedidos, horários e consultas são registrados no sistema; os pagamentos são coordenados manualmente.'],
  // accesibilidad
  'a11y.title': ['Accesibilidad', 'Accessibility', 'Acessibilidade'],
  'a11y.size': ['Tamaño del contenido', 'Content size', 'Tamanho do conteúdo'],
  'a11y.contrast': ['Alto contraste', 'High contrast', 'Alto contraste'],
  'a11y.links': ['Subrayar enlaces', 'Underline links', 'Sublinhar links'],
  'a11y.motion': ['Reducir animaciones', 'Reduce motion', 'Reduzir animações'],
  'a11y.dyslexia': ['Fuente fácil de leer', 'Easy-to-read font', 'Fonte fácil de ler'],
  'a11y.spacing': ['Más espacio entre líneas', 'More line spacing', 'Mais espaço entre linhas'],
  'a11y.cursor': ['Cursor grande', 'Large cursor', 'Cursor grande'],
  'a11y.focus': ['Resaltar el foco del teclado', 'Highlight keyboard focus', 'Destacar o foco do teclado'],
  'a11y.read': ['Leer la página en voz alta', 'Read the page aloud', 'Ler a página em voz alta'],
  'a11y.stop': ['Detener lectura', 'Stop reading', 'Parar a leitura'],
  'a11y.reset': ['Restablecer todo', 'Reset all', 'Redefinir tudo'],
  'a11y.close': ['Cerrar', 'Close', 'Fechar'],
  'a11y.hint': ['Usa Tab para navegar y Enter para activar.', 'Use Tab to navigate and Enter to activate.', 'Use Tab para navegar e Enter para ativar.'],
  // inicio
  'home.eyebrow': ['Diseño exclusivo y confección a medida', 'Exclusive design and made-to-measure tailoring', 'Design exclusivo e confecção sob medida'],
  'home.intro.label': ['Introducción de Maison DALLA', 'Maison DALLA introduction', 'Introdução da Maison DALLA'],
  'home.intro.skip': ['Saltar introducción', 'Skip introduction', 'Pular introdução'],
  'home.h1a': ['El lujo de', 'The luxury of', 'O luxo de'],
  'home.h1b': ['ser único.', 'being unique.', 'ser único.'],
  'home.lead': ['Piezas creadas alrededor de ti. Una nueva expresión de la elegancia, diseñada para acompañar tu individualidad.', 'Pieces created around you. A new expression of elegance, designed to accompany your individuality.', 'Peças criadas ao seu redor. Uma nova expressão da elegância, desenhada para acompanhar a sua individualidade.'],
  'home.cta1': ['Reservar cita', 'Book an appointment', 'Agendar horário'],
  'home.cta2': ['Ver colección', 'View collection', 'Ver coleção'],
  'home.scroll': ['Descubrir', 'Discover', 'Descobrir'],
  'home.lookbook.eyebrow': ['Colección', 'Collection', 'Coleção'],
  'home.lookbook.title': ['El lookbook', 'The lookbook', 'O lookbook'],
  'home.lookbook.titleEnd': ['de la casa', 'by the house', 'da casa'],
  'home.lookbook.description': ['Piezas hechas a medida, vistas de cerca.', 'Made-to-measure pieces, seen up close.', 'Peças sob medida, vistas de perto.'],
  'home.lookbook.cta.eyebrow': ['Confección a medida', 'Made-to-measure tailoring', 'Confecção sob medida'],
  'home.lookbook.cta.text': ['¿No la ves? La hacemos para ti.', "Can't find it? We'll make it for you.", 'Não encontrou? Fazemos para você.'],
  'home.lookbook.cta.action': ['Pedir una cita', 'Request an appointment', 'Solicitar um horário'],
  'home.view': ['Ver pieza', 'View piece', 'Ver peça'],
  'home.soon': ['Foto próximamente', 'Photo coming soon', 'Foto em breve'],
  'home.cats.eyebrow': ['Explora', 'Explore', 'Explore'],
  'home.cats.title': ['Por categoría', 'By category', 'Por categoria'],
  'home.cats.one': ['1 pieza', '1 piece', '1 peça'],
  'home.cats.many': ['{n} piezas', '{n} pieces', '{n} peças'],
  'how.eyebrow': ['Así funciona', 'How it works', 'Como funciona'],
  'how.title': ['Tu pieza, paso a paso', 'Your piece, step by step', 'Sua peça, passo a passo'],
  'how.1.t': ['Diseño', 'Design', 'Design'],
  'how.1.d': ['Elige una pieza de la colección o parte de una idea propia. Nuestro equipo la interpreta contigo.', 'Choose a piece from the collection or start from your own idea. Our team interprets it with you.', 'Escolha uma peça da coleção ou parta de uma ideia própria. Nossa equipe a interpreta com você.'],
  'how.2.t': ['Personalización', 'Customization', 'Personalização'],
  'how.2.d': ['Ajusta tus medidas, elige el color y mira cómo cae la pieza en el atelier 3D.', 'Adjust your measurements, choose the color and see how the piece fits in the 3D atelier.', 'Ajuste suas medidas, escolha a cor e veja como a peça veste no ateliê 3D.'],
  'how.3.t': ['Confección', 'Tailoring', 'Confecção'],
  'how.3.d': ['Confeccionamos tu pieza a mano con tus medidas y la validamos contigo antes de entregarla.', 'We make your piece by hand to your measurements and review it with you before delivery.', 'Confeccionamos sua peça à mão com suas medidas e a validamos com você antes da entrega.'],
  'how.cta': ['Ir al atelier', 'Go to the atelier', 'Ir ao ateliê'],
  'feat.eyebrow': ['Selección de la casa', 'House selection', 'Seleção da casa'],
  'feat.a': ['Piezas', 'Featured', 'Peças'],
  'feat.b': ['destacadas', 'pieces', 'em destaque'],
  'feat.all': ['Ver colección completa', 'View full collection', 'Ver coleção completa'],
  'band.title': ['Tu pieza única empieza aquí.', 'Your unique piece starts here.', 'Sua peça única começa aqui.'],
  'band.text': ['Reserva una cita privada y diseñemos juntos algo hecho para ti.', "Book a private appointment and let's design something made for you.", 'Agende um horário privado e vamos criar juntos algo feito para você.'],
  // catálogo
  'cat.eyebrow': ['MAISON DALLA / COLECCIÓN', 'MAISON DALLA / COLLECTION', 'MAISON DALLA / COLEÇÃO'],
  'cat.title.a': ['El arte de', 'The art of', 'A arte de'],
  'cat.title.b': ['vestir.', 'dressing.', 'vestir.'],
  'cat.sub': ['Diseño contemporáneo, piezas seleccionadas y confección personalizada.', 'Contemporary design, curated pieces and personalized tailoring.', 'Design contemporâneo, peças selecionadas e confecção personalizada.'],
  'cat.all': ['Todas', 'All', 'Todas'],
  'cat.search': ['Buscar una pieza...', 'Search for a piece...', 'Buscar uma peça...'],
  'cat.add': ['Añadir a la bolsa', 'Add to bag', 'Adicionar à sacola'],
  'cat.details': ['Ver pieza', 'View piece', 'Ver peça'],
  'cat.close': ['Cerrar detalles', 'Close details', 'Fechar detalhes'],
  'cat.views': ['Vistas de la pieza', 'Piece views', 'Vistas da peça'],
  'cat.front': ['Frente', 'Front', 'Frente'],
  'cat.back': ['Espalda', 'Back', 'Costas'],
  'cat.backSoon': ['Vista trasera próximamente', 'Back view coming soon', 'Vista traseira em breve'],
  'cat.description': ['Descripción', 'Description', 'Descrição'],
  'cat.sizes': ['Tallas', 'Sizes', 'Tamanhos'],
  'cat.custom': ['Personalizar', 'Customize', 'Personalizar'],
  'cat.tag.made': ['A medida', 'Made to measure', 'Sob medida'],
  'cat.tag.col': ['Colección', 'Collection', 'Coleção'],
  'cat.empty': ['No encontramos piezas con esos criterios.', "We couldn't find pieces matching those criteria.", 'Não encontramos peças com esses critérios.'],
  'cat.reset': ['Ver todas las piezas', 'View all pieces', 'Ver todas as peças'],
  'cat.added': ['{name} añadido a la bolsa.', '{name} added to the bag.', '{name} adicionado à sacola.'],
  // citas
  'appointments.eyebrow': ['UNA EXPERIENCIA PRIVADA', 'A PRIVATE EXPERIENCE', 'UMA EXPERIÊNCIA PRIVADA'],
  'appointments.title.a': ['El atelier,', 'The atelier,', 'O ateliê,'],
  'appointments.title.b': ['para ti.', 'for you.', 'para você.'],
  'appointments.intro': ['Reserva una conversación con nuestro equipo para explorar tejidos, siluetas y posibilidades de confección.', 'Book a conversation with our team to explore fabrics, silhouettes and tailoring options.', 'Agende uma conversa com nossa equipe para explorar tecidos, silhuetas e possibilidades de confecção.'],
  'appointments.form': ['SOLICITUD DE CITA', 'APPOINTMENT REQUEST', 'SOLICITAÇÃO DE HORÁRIO'],
  'appointments.prompt': ['Cuéntanos qué imaginas.', 'Tell us what you have in mind.', 'Conte-nos o que você imagina.'],
  'appointments.name': ['Nombre completo', 'Full name', 'Nome completo'],
  'appointments.email': ['Correo electrónico', 'Email address', 'E-mail'],
  'appointments.date': ['Fecha preferida', 'Preferred date', 'Data preferida'],
  'appointments.type': ['Tipo de cita', 'Appointment type', 'Tipo de horário'],
  'appointments.details': ['¿Qué te gustaría crear?', 'What would you like to create?', 'O que você gostaria de criar?'],
  'appointments.placeholder': ['Cuéntanos sobre la ocasión, el diseño o tus ideas...', 'Tell us about the occasion, design or your ideas...', 'Conte-nos sobre a ocasião, o design ou suas ideias...'],
  'appointments.send': ['Enviar solicitud ↗', 'Send request ↗', 'Enviar solicitação ↗'],
  'appointments.disclaimer': ['La solicitud se guarda en el sistema para que el atelier la revise. No se envía una confirmación automática por correo.', 'Your request is saved for the atelier to review. No automatic email confirmation is sent.', 'Sua solicitação é salva para o ateliê analisar. Nenhuma confirmação automática por e-mail é enviada.'],
  'appointments.option.tailoring': ['Confección a medida', 'Made-to-measure tailoring', 'Confecção sob medida'],
  'appointments.option.style': ['Asesoría de estilo', 'Style consultation', 'Consultoria de estilo'],
  'appointments.option.collection': ['Accesorios y colección', 'Accessories and collection', 'Acessórios e coleção'],
  'appointments.option.virtual': ['Consulta virtual', 'Virtual consultation', 'Consulta virtual'],
  'appointments.success': ['Gracias{name}. Tu solicitud quedó registrada para que el atelier la revise.', 'Thank you{name}. Your request has been recorded for the atelier to review.', 'Obrigado{name}. Sua solicitação foi registrada para o ateliê analisar.'],
  // contacto
  'contact.eyebrow': ['MAISON DALLA / CONTACTO', 'MAISON DALLA / CONTACT', 'MAISON DALLA / CONTATO'],
  'contact.title.a': ['Hablemos de', "Let's talk about", 'Vamos falar sobre'],
  'contact.title.b': ['lo extraordinario.', 'the extraordinary.', 'o extraordinário.'],
  'contact.intro': ['Cada gran pieza empieza con una conversación. Cuéntanos qué tienes en mente y demos juntos el primer paso.', 'Every great piece begins with a conversation. Tell us what you have in mind and let’s take the first step together.', 'Toda grande peça começa com uma conversa. Conte-nos o que você tem em mente e vamos dar o primeiro passo juntos.'],
  'contact.options': ['Estamos para ayudarte', 'Here to help', 'Estamos aqui para ajudar'],
  'contact.response': ['Elige cómo quieres comenzar. Para una atención personalizada, agenda una cita con nuestro equipo.', 'Choose how you would like to begin. For personal service, book an appointment with our team.', 'Escolha como deseja começar. Para um atendimento personalizado, agende um horário com nossa equipe.'],
  'contact.private': ['DALLA Privado', 'DALLA Private', 'DALLA Privado'],
  'contact.private.text': ['Coordina una cita para conversar sobre una pieza a medida o una asesoría de estilo.', 'Book an appointment to discuss a made-to-measure piece or a style consultation.', 'Agende um horário para conversar sobre uma peça sob medida ou uma consultoria de estilo.'],
  'contact.book': ['Reservar una cita ↗', 'Book an appointment ↗', 'Agendar horário ↗'],
  'contact.support': ['Atención al cliente', 'Customer support', 'Atendimento ao cliente'],
  'contact.support.text': ['Envíanos una consulta o usa los canales comerciales que el atelier haya configurado.', 'Send us an inquiry or use the business contact channels configured by the atelier.', 'Envie uma consulta ou use os canais comerciais configurados pelo ateliê.'],
  'contact.email.label': ['Correo electrónico', 'Email', 'E-mail'],
  'contact.phone.label': ['Teléfono', 'Phone', 'Telefone'],
  'contact.whatsapp.label': ['WhatsApp', 'WhatsApp', 'WhatsApp'],
  'contact.instagram.label': ['Instagram', 'Instagram', 'Instagram'],
  'contact.write': ['ESCRÍBENOS', 'WRITE TO US', 'FALE CONOSCO'],
  'contact.form.title': ['Cuéntanos qué necesitas', 'Tell us what you need', 'Conte-nos o que você precisa'],
  'contact.name': ['Nombre', 'Name', 'Nome'],
  'contact.email': ['Correo', 'Email', 'E-mail'],
  'contact.message': ['Mensaje', 'Message', 'Mensagem'],
  'contact.channels.pending': ['Correo y WhatsApp estarán disponibles cuando el atelier configure sus datos comerciales.', 'Email and WhatsApp will be available when the atelier configures its business details.', 'E-mail e WhatsApp estarão disponíveis quando o ateliê configurar seus dados comerciais.'],
  'contact.success': ['Tu consulta quedó registrada. El atelier la revisará desde el panel de administración.', 'Your inquiry was recorded. The atelier will review it in the administration panel.', 'Sua consulta foi registrada. O ateliê a analisará pelo painel de administração.'],
  'contact.send': ['Enviar consulta ↗', 'Send inquiry ↗', 'Enviar consulta ↗'],
  'contact.privacy': ['Privacidad', 'Privacy', 'Privacidade'],
  'contact.privacy.text': ['Consulta cómo tratamos los datos que compartes con Maison DALLA.', 'Learn how we handle the information you share with Maison DALLA.', 'Saiba como tratamos os dados que você compartilha com a Maison DALLA.'],
  'privacy.eyebrow': ['MAISON DALLA / PRIVACIDAD', 'MAISON DALLA / PRIVACY', 'MAISON DALLA / PRIVACIDADE'],
  'privacy.title': ['Aviso de privacidad', 'Privacy notice', 'Aviso de privacidade'],
  'privacy.intro': ['Información sobre los datos personales que se recopilan al usar la tienda, las citas y los canales de contacto.', 'Information about personal data collected when using the shop, appointments and contact channels.', 'Informações sobre os dados pessoais coletados ao usar a loja, os agendamentos e os canais de contato.'],
  'privacy.draft.title': ['Borrador para revisión', 'Draft for review', 'Rascunho para revisão'],
  'privacy.draft.body': ['Este borrador describe el funcionamiento actual de la aplicación. Completa los datos entre corchetes y valida los requisitos legales aplicables antes de publicarlo. No sustituye la revisión de un profesional legal.', 'This draft describes the application as it currently works. Complete the bracketed information and verify applicable legal requirements before publishing. It is not a substitute for review by a legal professional.', 'Este rascunho descreve o funcionamento atual do aplicativo. Complete as informações entre colchetes e verifique os requisitos legais aplicáveis antes de publicar. Não substitui a revisão de um profissional jurídico.'],
  'privacy.version': ['Vigencia: completar la fecha antes de publicar.', 'Effective date: complete before publishing.', 'Vigência: preencher a data antes de publicar.'],
  'privacy.controller.title': ['Quién es responsable', 'Who is responsible', 'Quem é responsável'],
  'privacy.controller.body': ['Maison DALLA [completar razón social o nombre legal, país y domicilio] es responsable del tratamiento de los datos de esta tienda. Para consultas de privacidad, contacta al negocio mediante los canales publicados en Contacto y confirma allí el correo designado para estos asuntos.', 'Maison DALLA [complete the registered or legal name, country and address] is responsible for handling data on this shop. For privacy questions, contact the business through the channels on the Contact page and confirm the email address designated for these matters.', 'Maison DALLA [preencher a razão social ou nome legal, país e endereço] é responsável pelo tratamento dos dados desta loja. Para dúvidas sobre privacidade, entre em contato pelos canais publicados em Contato e confirme o e-mail designado para esses assuntos.'],
  'privacy.data.title': ['Qué información se utiliza', 'What information is used', 'Quais informações são utilizadas'],
  'privacy.data.body': ['Según las funciones que utilices, la aplicación puede guardar: nombre y correo de la cuenta; contraseña convertida en un hash (no se guarda como texto legible); nombre, correo y mensaje de las consultas; nombre, correo, fecha preferida, tipo y detalles de las citas; y datos de pedidos, como productos, cantidades, talla, color, medidas que decidas proporcionar, totales, promoción, método y estado del pago. Comparte solo la información necesaria.', 'Depending on the features you use, the application may store: account name and email; password converted to a hash (not stored as readable text); name, email and message in inquiries; name, email, preferred date, type and details for appointments; and order data such as products, quantities, size, color, measurements you choose to provide, totals, promotion, payment method and payment status. Share only information that is necessary.', 'Conforme às funções utilizadas, o aplicativo pode armazenar: nome e e-mail da conta; senha convertida em hash (não armazenada como texto legível); nome, e-mail e mensagem das consultas; nome, e-mail, data preferida, tipo e detalhes dos agendamentos; e dados dos pedidos, como produtos, quantidades, tamanho, cor, medidas que você decidir fornecer, totais, promoção, método e status do pagamento. Compartilhe apenas as informações necessárias.'],
  'privacy.purposes.title': ['Para qué se usan', 'How information is used', 'Para que as informações são usadas'],
  'privacy.purposes.body': ['Los datos se utilizan para crear y proteger cuentas, gestionar pedidos y citas, responder consultas, coordinar pagos manuales y prestar soporte. El personal autorizado del atelier puede revisar la información necesaria desde el panel de administración.', 'Data is used to create and secure accounts, manage orders and appointments, respond to inquiries, coordinate manual payments and provide support. Authorized atelier staff may review the information needed through the administration panel.', 'Os dados são usados para criar e proteger contas, gerenciar pedidos e agendamentos, responder consultas, coordenar pagamentos manuais e prestar suporte. A equipe autorizada do ateliê pode consultar as informações necessárias pelo painel de administração.'],
  'privacy.payments.title': ['Pagos y comunicaciones', 'Payments and communications', 'Pagamentos e comunicações'],
  'privacy.payments.body': ['La aplicación no procesa pagos con tarjeta ni tiene una pasarela de pago en línea; los pagos se coordinan manualmente. Los formularios guardan las consultas en la base de datos para que el atelier las gestione, pero no envían correos automáticos. No incluyas información de tarjetas ni datos financieros en los mensajes.', 'The application does not process card payments or provide an online payment gateway; payments are coordinated manually. Forms save inquiries in the database for the atelier to manage, but do not send automatic emails. Do not include card details or financial information in messages.', 'O aplicativo não processa pagamentos com cartão nem possui uma plataforma de pagamento on-line; os pagamentos são coordenados manualmente. Os formulários salvam as consultas no banco de dados para o ateliê gerenciar, mas não enviam e-mails automáticos. Não inclua dados de cartão ou informações financeiras nas mensagens.'],
  'privacy.storage.title': ['Almacenamiento, seguridad y conservación', 'Storage, security and retention', 'Armazenamento, segurança e retenção'],
  'privacy.storage.body': ['Los datos de la tienda se guardan en una base PostgreSQL mediante la API del sitio. El navegador puede guardar preferencias de idioma, tema y accesibilidad; al iniciar sesión, conserva un token durante la sesión del navegador. Las contraseñas se almacenan como hash y las funciones de administración requieren autenticación. La aplicación aún no define un plazo de conservación ni borrado automático: ese plazo y el procedimiento de eliminación deben establecerse antes de publicar.', 'Shop data is stored in a PostgreSQL database through the site API. The browser may store language, theme and accessibility preferences; when signed in, it keeps a token for the browser session. Passwords are stored as hashes and administration features require authentication. The application does not yet define a retention period or automatic deletion; both the period and deletion process should be set before launch.', 'Os dados da loja são armazenados em um banco PostgreSQL por meio da API do site. O navegador pode armazenar preferências de idioma, tema e acessibilidade; quando conectado, mantém um token durante a sessão do navegador. As senhas são armazenadas como hash e as funções administrativas exigem autenticação. O aplicativo ainda não define prazo de retenção nem exclusão automática; ambos devem ser definidos antes da publicação.'],
  'privacy.providers.title': ['Proveedores y enlaces externos', 'Providers and external links', 'Fornecedores e links externos'],
  'privacy.providers.body': ['Para operar el sitio, los proveedores que alojan la API y la base de datos pueden procesar información. Antes de publicar, completa sus nombres, ubicaciones y cualquier transferencia internacional aplicable. La aplicación no integra actualmente herramientas de publicidad o analítica. Si abres enlaces de WhatsApp o Instagram, esos servicios aplican sus propias políticas de privacidad.', 'To operate the site, providers hosting the API and database may process information. Before publishing, complete their names, locations and any applicable international transfers. The application currently does not integrate advertising or analytics tools. If you open WhatsApp or Instagram links, those services apply their own privacy policies.', 'Para operar o site, os provedores que hospedam a API e o banco de dados podem processar informações. Antes de publicar, informe seus nomes, localizações e eventuais transferências internacionais. O aplicativo atualmente não integra ferramentas de publicidade ou análise. Ao abrir links do WhatsApp ou Instagram, aplicam-se as políticas de privacidade desses serviços.'],
  'privacy.rights.title': ['Tus solicitudes de privacidad', 'Your privacy requests', 'Suas solicitações de privacidade'],
  'privacy.rights.body': ['Puedes contactar al negocio para solicitar acceso, corrección o eliminación de tus datos, o plantear otras solicitudes reconocidas por la normativa aplicable. Se podrá pedir información para verificar tu identidad y podrían existir excepciones legales. Completa un canal específico para recibir y atender estas solicitudes antes de publicar.', 'You can contact the business to request access, correction or deletion of your data, or make other requests recognized by applicable law. Information may be requested to verify your identity, and legal exceptions may apply. Set up a specific channel for receiving and handling these requests before publishing.', 'Você pode entrar em contato com a empresa para solicitar acesso, correção ou exclusão dos seus dados, ou fazer outras solicitações previstas pela legislação aplicável. Poderão ser solicitadas informações para verificar sua identidade e podem existir exceções legais. Defina um canal específico para receber e atender essas solicitações antes de publicar.'],
  'privacy.minors.title': ['Información de menores de edad', 'Information about minors', 'Informações de menores de idade'],
  'privacy.minors.body': ['Si un pedido o una cita involucra a una persona menor de edad, un padre, madre o tutor debe gestionar la solicitud y compartir únicamente los datos necesarios. Revisa y completa las medidas de autorización y protección exigidas por la normativa aplicable antes de ofrecer el servicio.', 'If an order or appointment involves a minor, a parent or guardian should manage the request and share only necessary information. Review and complete the authorization and protection measures required by applicable law before offering the service.', 'Se um pedido ou agendamento envolver uma pessoa menor de idade, um dos pais ou responsável deve gerenciar a solicitação e compartilhar apenas os dados necessários. Revise e complete as medidas de autorização e proteção exigidas pela legislação aplicável antes de oferecer o serviço.'],
  'privacy.changes.title': ['Cambios en este aviso', 'Changes to this notice', 'Alterações neste aviso'],
  'privacy.changes.body': ['Este aviso puede actualizarse cuando cambien las funciones o las prácticas del negocio. Publica aquí la versión vigente y su fecha de actualización; si un cambio requiere informar o solicitar una decisión a los usuarios, hazlo conforme a la normativa aplicable.', 'This notice may be updated when the features or business practices change. Publish the current version and its update date here; if a change requires notifying users or obtaining a decision from them, do so as required by applicable law.', 'Este aviso pode ser atualizado quando as funções ou práticas comerciais mudarem. Publique aqui a versão vigente e sua data de atualização; se uma alteração exigir informar os usuários ou obter uma decisão deles, faça isso conforme a legislação aplicável.'],
  'privacy.contact.title': ['¿Tienes una consulta?', 'Have a question?', 'Tem alguma dúvida?'],
  'privacy.contact.body': ['Para consultas sobre esta información o solicitudes relacionadas con tus datos, ponte en contacto con Maison DALLA.', 'For questions about this notice or requests concerning your data, contact Maison DALLA.', 'Para dúvidas sobre este aviso ou solicitações relacionadas aos seus dados, entre em contato com a Maison DALLA.'],
  'privacy.contact.link': ['Ir a Contacto', 'Go to Contact', 'Ir para Contato'],
  'privacy.back': ['Volver a Contacto', 'Back to Contact', 'Voltar para Contato'],
  // bolsa
  'cart.selection': ['MAISON DALLA / TU SELECCIÓN', 'MAISON DALLA / YOUR SELECTION', 'MAISON DALLA / SUA SELEÇÃO'],
  'cart.title.a': ['Tu', 'Your', 'Sua'],
  'cart.title.b': ['bolsa.', 'bag.', 'sacola.'],
  'cart.empty.title': ['Tu bolsa está esperando una pieza especial.', 'Your bag is waiting for a special piece.', 'Sua sacola está esperando por uma peça especial.'],
  'cart.empty.text': ['Explora la colección o crea un diseño personalizado en el atelier.', 'Explore the collection or create a custom design at the atelier.', 'Explore a coleção ou crie um design personalizado no ateliê.'],
  'cart.explore': ['Explorar colección', 'Explore collection', 'Explorar coleção'],
  'cart.atelier': ['Ir al atelier', 'Go to the atelier', 'Ir ao ateliê'],
  'cart.made': ['CONFECCIÓN A MEDIDA', 'MADE TO MEASURE', 'CONFECÇÃO SOB MEDIDA'],
  'cart.collection': ['COLECCIÓN', 'COLLECTION', 'COLEÇÃO'],
  'cart.sizeColor': ['Talla: {size} · Color: {color}', 'Size: {size} · Color: {color}', 'Tamanho: {size} · Cor: {color}'],
  'cart.measurements': ['Medidas guardadas: pecho {bust} cm · cintura {waist} cm · cadera {hips} cm · estatura {height} cm', 'Saved measurements: bust {bust} cm · waist {waist} cm · hips {hips} cm · height {height} cm', 'Medidas salvas: busto {bust} cm · cintura {waist} cm · quadril {hips} cm · altura {height} cm'],
  'cart.remove': ['Eliminar', 'Remove', 'Remover'],
  'cart.summary': ['Resumen del pedido', 'Order summary', 'Resumo do pedido'],
  'cart.subtotal': ['Subtotal', 'Subtotal', 'Subtotal'],
  'cart.discount': ['Descuento', 'Discount', 'Desconto'],
  'cart.taxable': ['Base imponible', 'Taxable amount', 'Base tributável'],
  'cart.tax': ['ITBMS (7% ilustrativo)', 'ITBMS (illustrative 7%)', 'ITBMS (7% ilustrativo)'],
  'cart.total': ['Total estimado', 'Estimated total', 'Total estimado'],
  'cart.promo': ['Código promocional', 'Promo code', 'Código promocional'],
  'cart.code': ['Código', 'Code', 'Código'],
  'cart.apply': ['Aplicar', 'Apply', 'Aplicar'],
  'cart.checkout': ['Continuar al pago', 'Continue to checkout', 'Continuar para o pagamento'],
  'cart.checkout.heading': ['Guardar pedido', 'Place order', 'Registrar pedido'],
  'cart.checkout.register': ['Crear cuenta', 'Create account', 'Criar conta'],
  'cart.checkout.login': ['Ya tengo cuenta', 'I already have an account', 'Já tenho uma conta'],
  'cart.checkout.name': ['Nombre', 'Name', 'Nome'],
  'cart.checkout.email': ['Correo', 'Email', 'E-mail'],
  'cart.checkout.password': ['Contraseña', 'Password', 'Senha'],
  'cart.checkout.password.register': ['Usa al menos 8 caracteres, incluyendo una letra y un número.', 'Use at least 8 characters, including a letter and a number.', 'Use pelo menos 8 caracteres, incluindo uma letra e um número.'],
  'cart.checkout.password.login': ['Escribe la contraseña de tu cuenta.', 'Enter your account password.', 'Digite a senha da sua conta.'],
  'cart.checkout.payment': ['Forma de pago', 'Payment method', 'Forma de pagamento'],
  'cart.checkout.transfer': ['Transferencia bancaria', 'Bank transfer', 'Transferência bancária'],
  'cart.checkout.yappy': ['Yappy', 'Yappy', 'Yappy'],
  'cart.checkout.coordinate': ['Coordinar con el atelier', 'Coordinate with the atelier', 'Combinar com o ateliê'],
  'cart.checkout.pending': ['El pedido queda pendiente; esta página no procesa pagos. El atelier coordinará el pago y confirmará la recepción manualmente.', 'The order remains pending; this page does not process payments. The atelier will coordinate payment and manually confirm receipt.', 'O pedido fica pendente; esta página não processa pagamentos. O ateliê combinará o pagamento e confirmará o recebimento manualmente.'],
  'cart.checkout.saving': ['Guardando…', 'Saving…', 'Salvando…'],
  'cart.checkout.submit': ['Registrar pedido pendiente', 'Place pending order', 'Registrar pedido pendente'],
  'cart.checkout.cancel': ['Cancelar', 'Cancel', 'Cancelar'],
  'cart.checkout.accountRequired': ['Usa una cuenta de cliente para realizar el pedido.', 'Use a customer account to place an order.', 'Use uma conta de cliente para fazer o pedido.'],
  'cart.order.success': ['Pedido #{id} registrado por B/. {total}. Pago pendiente de coordinación; no se ha procesado ningún cobro.', 'Order #{id} placed for B/. {total}. Payment is pending coordination; no charge has been processed.', 'Pedido #{id} registrado por B/. {total}. Pagamento pendente de coordenação; nenhuma cobrança foi processada.'],
  'cart.legal': ['Los pedidos se registran, pero el sitio no procesa pagos: el atelier coordina y confirma el pago manualmente. Los impuestos y descuentos son estimados y deben validarse antes de publicar.', 'Orders are recorded, but this site does not process payments: the atelier coordinates and confirms payment manually. Taxes and discounts are estimates and must be verified before launch.', 'Os pedidos são registrados, mas o site não processa pagamentos: o ateliê coordena e confirma o pagamento manualmente. Impostos e descontos são estimativas e devem ser verificados antes da publicação.'],
  'cart.promo.success': ['Descuento del 10% aplicado; se validará al registrar el pedido.', '10% discount applied; it will be validated when the order is submitted.', 'Desconto de 10% aplicado; será validado ao registrar o pedido.'],
  'cart.promo.invalid': ['Código no válido.', 'Invalid code.', 'Código inválido.'],
  'cart.promo.empty': ['Introduce un código.', 'Enter a code.', 'Digite um código.'],
  'cart.checkout.notice': ['El pedido queda pendiente de coordinación; no se realiza ningún cobro en línea.', 'The order remains pending coordination; no online charge is made.', 'O pedido fica pendente de coordenação; nenhuma cobrança online é realizada.'],
  'cart.increase': ['Aumentar cantidad', 'Increase quantity', 'Aumentar quantidade'],
  'cart.decrease': ['Reducir cantidad', 'Decrease quantity', 'Reduzir quantidade'],
  // administración
  'admin.title.a': ['Panel de', 'Administration', 'Painel de'],
  'admin.title.b': ['administración.', 'panel.', 'administração.'],
  'admin.demo': ['Panel conectado al servidor', 'Server-connected admin panel', 'Painel conectado ao servidor'],
  'admin.warning': ['Los cambios administrativos se guardan en PostgreSQL; protege las credenciales y revisa permisos antes de publicar.', 'Admin changes are saved in PostgreSQL; protect credentials and review permissions before launch.', 'As alterações administrativas são salvas no PostgreSQL; proteja as credenciais e revise as permissões antes de publicar.'],
  'admin.products': ['Productos', 'Products', 'Produtos'],
  'admin.categories': ['Categorías', 'Categories', 'Categorias'],
  'admin.orders': ['Pedidos', 'Orders', 'Pedidos'],
  'admin.appointments': ['Citas', 'Appointments', 'Horários'],
  'admin.pending': ['Pago manual pendiente', 'Manual payment pending', 'Pagamento manual pendente'],
  'admin.crud': ['CATÁLOGO / ADMINISTRACIÓN POSTGRESQL', 'CATALOG / POSTGRESQL ADMIN', 'CATÁLOGO / ADMINISTRAÇÃO POSTGRESQL'],
  'admin.edit': ['Editar producto', 'Edit product', 'Editar produto'],
  'admin.create': ['Crear producto', 'Create product', 'Criar produto'],
  'admin.name': ['Nombre', 'Name', 'Nome'],
  'admin.price': ['Precio (B/.)', 'Price (B/.)', 'Preço (B/.)'],
  'admin.category': ['Categoría', 'Category', 'Categoria'],
  'admin.image': ['URL de imagen', 'Image URL', 'URL da imagem'],
  'admin.description': ['Descripción', 'Description', 'Descrição'],
  'admin.made': ['Confección a medida', 'Made to measure', 'Confecção sob medida'],
  'admin.save': ['Guardar cambios', 'Save changes', 'Salvar alterações'],
  'admin.clear': ['Limpiar', 'Clear', 'Limpar'],
  'admin.inventory': ['Inventario', 'Inventory', 'Inventário'],
  'admin.pieces': ['{count} piezas', '{count} pieces', '{count} peças'],
  'admin.collection': ['Colección', 'Collection', 'Coleção'],
  'admin.custom': ['A medida', 'Made to measure', 'Sob medida'],
  'admin.edit.button': ['Editar', 'Edit', 'Editar'],
  'admin.delete': ['Eliminar', 'Delete', 'Excluir'],
  'admin.error': ['Completa los campos con valores válidos.', 'Complete the fields with valid values.', 'Preencha os campos com valores válidos.'],
  'admin.updated': ['Producto actualizado en memoria.', 'Product updated in memory.', 'Produto atualizado na memória.'],
  'admin.created': ['Producto creado en memoria.', 'Product created in memory.', 'Produto criado na memória.'],
  'admin.editing': ['Editando {name}', 'Editing {name}', 'Editando {name}'],
  'admin.deleted': ['Producto eliminado de la sesión actual.', 'Product removed from the current session.', 'Produto removido da sessão atual.'],
  'admin.category.dresses': ['Vestidos', 'Dresses', 'Vestidos'],
  'admin.category.blouses': ['Blusas', 'Blouses', 'Blusas'],
  'admin.category.blazers': ['Blazers', 'Blazers', 'Blazers'],
  'admin.category.shoes': ['Calzado', 'Shoes', 'Calçados'],
  'admin.category.accessories': ['Accesorios', 'Accessories', 'Acessórios'],
  // atelier
  'atelier.aria': ['Probador virtual', 'Virtual fitting room', 'Provador virtual'],
  'atelier.eyebrow': ['Probador Virtual', 'Virtual Fitting Room', 'Provador Virtual'],
  'atelier.title.a': ['Tu silueta.', 'Your silhouette.', 'Sua silhueta.'],
  'atelier.title.b': ['Tu diseño.', 'Your design.', 'Seu design.'],
  'atelier.intro': ['Ajusta tus medidas y elige una pieza del catálogo para verla puesta.', 'Adjust your measurements and choose a catalog piece to see it fitted.', 'Ajuste suas medidas e escolha uma peça do catálogo para vê-la vestida.'],
  'atelier.measurements': ['Medidas personalizadas', 'Custom measurements', 'Medidas personalizadas'],
  'atelier.estimated': ['Talla estimada', 'Estimated size', 'Tamanho estimado'],
  'atelier.body': ['Tipo de anatomía', 'Body type', 'Tipo de corpo'],
  'atelier.female': ['Femenina', 'Female', 'Feminino'],
  'atelier.male': ['Masculina', 'Male', 'Masculino'],
  'atelier.garmentSize': ['Talla de la prenda', 'Garment size', 'Tamanho da peça'],
  'atelier.auto': ['Auto · {size}', 'Auto · {size}', 'Auto · {size}'],
  'atelier.fit': ['Cambia la talla y mira cómo la prenda queda justa o holgada sobre tus medidas.', 'Change the size to see how the garment fits your measurements.', 'Altere o tamanho para ver como a peça fica justa ou folgada nas suas medidas.'],
  'atelier.color': ['Color', 'Color', 'Cor'],
  'atelier.add': ['Añadir a la bolsa', 'Add to bag', 'Adicionar à sacola'],
  'atelier.book': ['Reservar cita con estas medidas', 'Book an appointment with these measurements', 'Agendar horário com estas medidas'],
  'atelier.reset': ['Restablecer medidas', 'Reset measurements', 'Redefinir medidas'],
  'atelier.disclaimer': ['La talla estimada es orientativa. El ajuste definitivo requiere validar el patrón y las medidas con el atelier.', 'The estimated size is a guide. Final fit requires the atelier to validate the pattern and measurements.', 'O tamanho estimado é apenas uma referência. O ajuste final exige validar o molde e as medidas com o ateliê.'],
  'atelier.catalog': ['Catálogo', 'Catalog', 'Catálogo'],
  'atelier.field.bust': ['Busto / Pecho', 'Bust / Chest', 'Busto / Peito'],
  'atelier.field.waist': ['Cintura', 'Waist', 'Cintura'],
  'atelier.field.hips': ['Cadera', 'Hips', 'Quadril'],
  'atelier.field.height': ['Estatura', 'Height', 'Altura'],
  'atelier.added': ['{name} añadido a la bolsa.', '{name} added to the bag.', '{name} adicionado à sacola.'],
  'atelier.select': ['Elige primero una pieza del catálogo.', 'Choose a catalog piece first.', 'Escolha primeiro uma peça do catálogo.'],
  'admin.category.nightDresses': ['Vestidos de noche', 'Evening dresses', 'Vestidos de noite'],
  'admin.category.xvDresses': ['Vestidos de XV', 'Quinceañera dresses', 'Vestidos de XV'],
  'admin.category.shirts': ['Camisas', 'Shirts', 'Camisas'],
  'admin.category.panama': ['Trajes Panameños', 'Panamanian outfits', 'Trajes panamenhos'],
  'aria.nav': ['Navegación principal', 'Main navigation', 'Navegação principal'],
  'aria.mobileMenu': ['Menú móvil', 'Mobile menu', 'Menu móvel'],
  'product.1.name': ['Camisa', 'Shirt', 'Camisa'],
  'product.1.description': ['Camisa de algodón con cuello de pico y mangas cortas.', 'Cotton shirt with a V-neck and short sleeves.', 'Camisa de algodão com decote em V e mangas curtas.'],
  'product.2.name': ['Blusa Épure', 'Épure blouse', 'Blusa Épure'],
  'product.2.description': ['Blusa de líneas limpias para una elegancia cotidiana.', 'A clean-lined blouse for everyday elegance.', 'Blusa de linhas limpas para uma elegância cotidiana.'],
  'product.3.name': ['Vestido Noche Royale', 'Noche Royale evening dress', 'Vestido Noche Royale'],
  'product.3.description': ['Vestido largo de noche en satén, de silueta ajustada y caída fluida.', 'Long satin evening dress with a fitted silhouette and fluid drape.', 'Vestido longo de noite em cetim, com silhueta ajustada e caimento fluido.'],
  'product.4.name': ['Vestido XV Aurora', 'Aurora quinceañera dress', 'Vestido XV Aurora'],
  'product.4.description': ['Vestido de quinceañera con falda amplia y corpiño bordado, confeccionado a medida.', 'Quinceañera dress with a full skirt and embroidered bodice, made to measure.', 'Vestido de debutante com saia ampla e corpete bordado, feito sob medida.'],
  'product.5.name': ['Traje Típico', 'Traditional Panamanian outfit', 'Traje Típico'],
  'product.5.description': ['Traje típico panameño de gala con encajes y detalles bordados, hecho a medida.', 'Traditional Panamanian formal outfit with lace and embroidered details, made to measure.', 'Traje típico panamenho de gala com rendas e detalhes bordados, feito sob medida.'],
  'product.category.Camisas': ['Camisas', 'Shirts', 'Camisas'],
  'product.category.Blusas': ['Blusas', 'Blouses', 'Blusas'],
  'product.category.Vestidos de noche': ['Vestidos de noche', 'Evening dresses', 'Vestidos de noite'],
  'product.category.Vestidos de XV': ['Vestidos de XV', 'Quinceañera dresses', 'Vestidos de XV'],
  'product.category.Trajes Panameños': ['Trajes Panameños', 'Panamanian outfits', 'Trajes panamenhos'],
  'home.marquee.shipping': ['Envíos a todo el país', 'Shipping nationwide', 'Envios para todo o país'],
  'home.marquee.style': ['Moda con carácter', 'Fashion with character', 'Moda com personalidade'],
  'home.marquee.custom': ['Hecho a tu medida', 'Made to measure', 'Feito sob medida'],
  'home.marquee.appointment': ['Agenda tu cita', 'Book your appointment', 'Agende seu horário'],
  'fitting.canvas': ['Maniquí 3D con la prenda seleccionada. Arrastra para girarlo.', '3D mannequin with the selected garment. Drag to rotate.', 'Manequim 3D com a peça selecionada. Arraste para girar.'],
  'fitting.loading': ['Cargando prenda…', 'Loading garment…', 'Carregando peça…'],
  'fitting.error': ['No se pudo cargar esta prenda. Prueba con otra.', 'This garment could not be loaded. Try another.', 'Não foi possível carregar esta peça. Tente outra.'],
  'fitting.kind.label': ['Tipo de prenda', 'Garment type', 'Tipo de peça'],
  'fitting.kind.vestido': ['Vestido', 'Dress', 'Vestido'],
  'fitting.kind.top': ['Parte de arriba', 'Top', 'Parte de cima'],
  'fitting.kind.pantalon': ['Pantalón', 'Trousers', 'Calça'],
  'fitting.kind.abrigo': ['Abrigo', 'Coat', 'Casaco'],
  'fitting.size': ['Tamaño', 'Size', 'Tamanho'],
  'fitting.height': ['Altura', 'Height', 'Altura'],
  'fitting.remove': ['Quitar prenda', 'Remove garment', 'Remover peça'],
  'fitting.choose': ['Elige una prenda del catálogo para verla puesta.', 'Choose a catalog garment to see it fitted.', 'Escolha uma peça do catálogo para vê-la vestida.'],
  'fitting.stop': ['Detener giro', 'Stop rotation', 'Parar rotação'],
  'fitting.rotate': ['Girar solo', 'Rotate automatically', 'Girar automaticamente'],
  'fitting.drag': ['Arrastra para girar', 'Drag to rotate', 'Arraste para girar'],
  'admin.text.title': ['Cambiar textos de las páginas', 'Edit page text', 'Editar textos das páginas'],
  'admin.text.help': ['Elige una página e idioma. Edita cada texto y guarda; los cambios se conservan en este navegador.', 'Choose a page and language. Edit each text and save; changes are stored in this browser.', 'Escolha uma página e idioma. Edite cada texto e salve; as alterações ficam neste navegador.'],
  'admin.text.page': ['Página', 'Page', 'Página'],
  'admin.text.language': ['Idioma de edición', 'Editing language', 'Idioma de edição'],
  'admin.text.select': ['Selecciona una página', 'Select a page', 'Selecione uma página'],
  'admin.text.home': ['Inicio', 'Home', 'Início'],
  'admin.text.catalog': ['Catálogo', 'Catalog', 'Catálogo'],
  'admin.text.about': ['Nosotros', 'About us', 'Sobre nós'],
  'admin.text.appointments': ['Citas', 'Appointments', 'Horários'],
  'admin.text.contact': ['Contacto', 'Contact', 'Contato'],
  'admin.text.cart': ['Bolsa', 'Shopping bag', 'Sacola'],
  'admin.text.atelier': ['Probador Virtual', 'Virtual Fitting Room', 'Provador Virtual'],
  'admin.text.site': ['Menú y pie de página', 'Menu and footer', 'Menu e rodapé'],
  'admin.text.accessibility': ['Accesibilidad', 'Accessibility', 'Acessibilidade'],
  'admin.text.admin': ['Administración', 'Administration', 'Administração'],
  'admin.text.item': ['Texto visible {number}', 'Visible text {number}', 'Texto visível {number}'],
  'admin.text.placeholder': ['Escribe aquí el texto nuevo...', 'Type the new text here...', 'Digite o novo texto aqui...'],
  'admin.text.save': ['Guardar textos', 'Save text', 'Salvar textos'],
  'admin.text.reset': ['Restaurar textos originales de esta página', 'Restore this page’s original text', 'Restaurar textos originais desta página'],
  'admin.text.saved': ['Textos guardados. Ya puedes ver los cambios en el sitio.', 'Text saved. Your changes are now visible on the site.', 'Textos salvos. Suas alterações já estão visíveis no site.'],
  'admin.text.restored': ['Se restauraron los textos originales de esta página.', 'The original text for this page has been restored.', 'Os textos originais desta página foram restaurados.']
};
const IDX: Record<Lang, number> = { es: 0, en: 1, pt: 2 };

/** Idioma del sitio. Uso en vistas: {{ t('clave') }}. Se recuerda entre visitas y actualiza <html lang>. */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly api = inject(ApiService);
  readonly lang = signal<Lang>(this.initial());
  readonly current = computed(() => LANGS.find(l => l.code === this.lang())!);
  readonly textOverrides = signal<Record<string, Partial<Record<Lang, string>>>>(this.loadTextOverrides());
  readonly contentLoadError = signal('');

  constructor() {
    void this.refreshServerOverrides().catch(error => {
      this.contentLoadError.set(this.api.errorMessage(error, 'No se pudieron cargar los textos publicados.'));
    });
    effect(() => {
      const l = this.lang();
      if (typeof document === 'undefined') return;
      document.documentElement.lang = l;
      try { localStorage.setItem('dalla-lang', l); } catch { /* sin almacenamiento */ }
    });
    effect(() => {
      try { localStorage.setItem('dalla-text-overrides', JSON.stringify(this.textOverrides())); } catch { /* sin almacenamiento */ }
    });
  }

  set(l: Lang): void { this.lang.set(l); }

  t(key: string, vars?: Record<string, string | number>): string {
    const entry = D[key];
    let s = this.textOverrides()[key]?.[this.lang()] ?? (entry ? entry[IDX[this.lang()]] : key);
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace('{' + k + '}', String(v));
    return s;
  }

  text(key: string, lang: Lang, fallback?: string): string {
    return this.textOverrides()[key]?.[lang] ?? D[key]?.[IDX[lang]] ?? fallback ?? key;
  }

  defaultText(key: string, lang: Lang): string {
    return D[key]?.[IDX[lang]] ?? key;
  }

  async refreshServerOverrides(): Promise<void> {
    const overrides = await this.api.getSiteTextOverrides();
    this.textOverrides.set(overrides);
    this.contentLoadError.set('');
  }

  async publishTextOverrides(overrides: SiteTextOverrides): Promise<void> {
    await this.api.saveSiteTextOverrides(overrides);
    this.textOverrides.set(overrides);
  }

  editableTexts(): EditableText[] {
    return Object.keys(D).filter(key => !key.startsWith('admin.'))
      .map(key => ({ key, page: this.pageForKey(key) }));
  }

  saveTexts(values: { key: string; lang: Lang; value: string }[]): void {
    this.textOverrides.update(current => {
      const next = { ...current };
      for (const { key, lang, value } of values) {
        next[key] = { ...next[key], [lang]: value };
      }
      return next;
    });
  }

  resetTexts(keys: string[], lang: Lang): void {
    this.textOverrides.update(current => {
      const next = { ...current };
      for (const key of keys) {
        const values = { ...next[key] };
        delete values[lang];
        if (Object.keys(values).length) next[key] = values;
        else delete next[key];
      }
      return next;
    });
  }

  productName(id: number, fallback: string): string {
    const key = `product.${id}.name`;
    const value = this.t(key);
    return value === key ? fallback : value;
  }

  productDescription(id: number, fallback: string): string {
    const key = `product.${id}.description`;
    const value = this.t(key);
    return value === key ? fallback : value;
  }

  productCategory(category: string): string {
    const key = `product.category.${category}`;
    const value = this.t(key);
    return value === key ? category : value;
  }

  private initial(): Lang {
    try {
      const saved = localStorage.getItem('dalla-lang');
      if (saved === 'es' || saved === 'en' || saved === 'pt') return saved;
    } catch { /* sin almacenamiento */ }
    return 'es';
  }

  private loadTextOverrides(): Record<string, Partial<Record<Lang, string>>> {
    try {
      const raw = localStorage.getItem('dalla-text-overrides');
      if (raw) return JSON.parse(raw) as Record<string, Partial<Record<Lang, string>>>;
    } catch { /* sin almacenamiento */ }
    return {};
  }

  private pageForKey(key: string): TextPage {
    if (/^(a11y|aria\.a11y)/.test(key)) return 'accessibility';
    if (/^(home|how|feat|band)\./.test(key)) return 'home';
    if (/^(cat|product)\./.test(key)) return 'catalog';
    if (key.startsWith('appointments.')) return 'appointments';
    if (key.startsWith('privacy.')) return 'privacy';
    if (key.startsWith('contact.')) return 'contact';
    if (key.startsWith('cart.')) return 'cart';
    if (key.startsWith('admin.')) return 'admin';
    if (/^(atelier|fitting)\./.test(key)) return 'atelier';
    if (key.startsWith('footer.')) return 'site';
    return 'site';
  }
}