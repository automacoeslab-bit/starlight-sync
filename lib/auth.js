const passport = require('passport')
const GoogleStrategy = require('passport-google-oauth20').Strategy
const session = require('express-session')

function setupAuth(app) {
  app.use(session({
    secret: process.env.SESSION_SECRET || 'dev-secret-troque-em-producao',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    }
  }))

  app.use(passport.initialize())
  app.use(passport.session())

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.CALLBACK_URL || 'http://localhost:3333/auth/google/callback'
    }, (accessToken, refreshToken, profile, done) => {
      done(null, {
        id: profile.id,
        email: profile.emails[0].value,
        nome: profile.displayName,
        avatar: profile.photos[0]?.value || null
      })
    }))
  }

  passport.serializeUser((user, done) => done(null, user))
  passport.deserializeUser((user, done) => done(null, user))

  app.get('/auth/google',
    passport.authenticate('google', { scope: ['profile', 'email'] })
  )

  app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/?erro=auth' }),
    (req, res) => res.redirect('/')
  )

  app.get('/auth/logout', (req, res) => {
    req.logout(() => res.redirect('/'))
  })

  app.get('/auth/me', (req, res) => {
    res.json(req.user || null)
  })
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Não autenticado' })
  next()
}

module.exports = { setupAuth, requireAuth }
