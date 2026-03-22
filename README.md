<<<<<<< HEAD
# FitStudy - Onze Studie App! 📚

Hoi! We hebben deze app gebouwd omdat we het zat waren om met miljoenen verschillende tools te jongleren om ons studie bij te houden. FitStudy is basically alles wat we nodig hadden op één plek - taakbeheer, wellness tracking, focus timers, en zelfs analytics voor onze docenten.

## Wat zit erin? 🚀

### Voor Studenten (zoals wij!)
- **Taakbeheer**: Eindelijk! Een plek om al onze opdrachten te dumpen en ze bij te houden
- **Kalender View**: Zien wanneer alles af moet zodat we op tijd kunnen panikeren 😅
- **Focus Timer**: Pomodoro-sessies die ons echt helpen concentreren (meestal dan)
- **Wellness Check-ins**: Onze stress bijhouden omdat laten we eerlijk zijn, studeren is stressvol
- **Progress Tracking**: Zien of we echt dingen gedaan krijgen of gewoon uitstellen

### Voor Docenten & Mentoren
- **Student Analytics**: Zien hoe de klas ervoor staat zonder ons na te hoeven jagen
- **Individuele Monitoring**: Inchecken bij studenten die misschien moeite hebben
- **At-Risk Alerts**: Notificaties krijgen als iemand extra hulp nodig heeft
- **Progress Reports**: Echt nuttige data voor ouderavonden

## Hoe we het gebouwd hebben 🛠️

### Backend Spul
- **Node.js + Express.js**: Onze API server (dat hebben we op de harde manier geleerd)
- **Prisma**: Database ORM die ons redde van het schrijven van raw SQL (dank god)
- **PostgreSQL**: Waar alle data woont (hopelijk gebackupt!)
- **JWT**: Voor de beveiliging (denken we?)
- **bcryptjs**: Voor wachtwoorden hashen want plaintext is niet oké

### Frontend Spul
- **Vanilla JavaScript**: Geen frameworks! We wilden het simpel houden
- **HTML5 & CSS3**: Maakte het er fatsoenlijk uit (hopelijk)
- **Responsive Design**: Werkt op onze telefoons tijdens de les 😜

## Hoe je het start ⚡

### Wat je eerst nodig hebt
- Node.js (v14+ - dat hebben we op de harde manier geleerd)
- PostgreSQL (zorg dat hij echt draait)
- npm of yarn (wat je ook fijn vindt)

### Database Setup
1. Zorg dat PostgreSQL draait
2. Maak de database:
```sql
CREATE DATABASE fitstudy;
```
(We noemden het naar ons project, creatief hè?)

### Backend Setup
1. Ga naar de backend folder:
```bash
cd backend
```

2. Installeer alle spul:
```bash
npm install
```

3. Zet je environment variables:
```bash
echo DATABASE_URL="postgresql://postgres:user@localhost:5432/fitstudy" > .env
echo JWT_SECRET="verander-dit-graag-we-meenen-het" >> .env
echo PORT=3001 >> .env
```

4. Genereer Prisma client:
```bash
npx prisma generate
```

5. Push de schema naar je database:
```bash
npx prisma db push
```

6. Start de server:
```bash
npm run dev
```

Backend draait op `http://localhost:3001`

### Frontend Setup
De frontend wordt geserveerd door de backend, dus als je de backend server start, ga je gewoon naar `http://localhost:3001` en je bent klaar!

## De app gebruiken 🎯

### Test Accounts (als je de database hebt geseed)
- **Student**: student@example.com / password123
- **Docent**: teacher@example.com / password123

### API Endpoints (voor de nieuwsgierigen)
- `POST /api/register` - Aanmelden
- `POST /api/login` - Inloggen
- `GET /api/tasks` - Je taken ophalen
- `POST /api/tasks` - Nieuwe taak toevoegen
- `POST /api/stress` - Stress level loggen
- `GET /api/exercises` - Exercise spul ophalen
- En nog veel meer... check de code!

## Project Structuur 📁

```
FitStudy/
├── backend/
│   ├── middleware/auth.js
│   ├── routes/ (al onze API endpoints)
│   ├── prisma/schema.prisma
│   ├── .env (je geheimen!)
│   ├── package.json
│   └── server.js
└── frontend/
    ├── index.html
    ├── styles.css
    └── script.js
```

## Wat we geleerd hebben 🎓

### Nieuwe Features toevoegen
1. Update de Prisma schema als je database changes nodig hebt
2. Maak nieuwe routes in `backend/routes/`
3. Voeg frontend spul toe in `frontend/script.js`
4. Bid dat het meteen werkt (dat doet het niet)

### Database Changes
1. Edit `prisma/schema.prisma`
2. Run `npx prisma db push`
3. Repareer alles wat je hebt gebroken

## Troubleshooting 🔧

### Problemen die we tegenkwamen

1. **Database Connection Error**
   - Draait PostgreSQL echt? (dat vergaten we vaak)
   - Check je `.env` file credentials
   - Zorg dat de database `fitstudy` bestaat

2. **CORS Errors**
   - Backend op 3001, frontend probeert ernaar te praten
   - We denken dat we dit hebben gefixt... hoop ik

3. **Authentication Issues**
   - Check je JWT secret in `.env`
   - Zorg dat tokens in localStorage zitten

4. **Port al in gebruik**
   - Verander PORT in `.env`
   - Of kill wat er ook die port gebruikt (we gebruikten vaak `taskkill`)

### Hulp krijgen
1. Check browser console (F12 is je beste vriend)
2. Kijk naar de terminal voor backend errors
3. Zorg dat `.env` echt is opgezet
4. Heb je de database migrations gedraaid? (dat vergaten we constant)

---

**Gebouwd door studenten, voor studenten. We zijn nog steeds aan het leren, dus wees aardig! 😊**

Als je dit gebruikt voor een schoolproject, succes! Je leert waarschijnlijk meer van debuggen dan van het daadwerkelijk schrijven van de code (zo hebben wij het ook geleerd).
=======
# FitStudy
FitStudy - Devops (Front + Backend) Beroepsproduct semester 3 blok 2
>>>>>>> 1ee74de2358df8e6b70092a125edfd18f64a4be0
