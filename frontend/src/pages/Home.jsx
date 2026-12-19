
import { Link } from 'react-router-dom';
import '../App.css';

const categories = [
  {
    number: '01',
    title: 'Construction Equipment',
    description: 'Reliable machinery for construction and building projects.',
    icon: '🏗️',
    category: 'construction',
  },
  {
    number: '02',
    title: 'Power Equipment',
    description: 'Tools and equipment to keep your operations running.',
    icon: '⚡',
    category: 'power-tools',
  },
  {
    number: '03',
    title: 'Industrial Equipment',
    description: 'Professional equipment for demanding work environments.',
    icon: '⚙️',
    category: '', // no single matching category: show all equipment
  },
];

const steps = [
  {
    number: '01',
    title: 'Find your equipment',
    description: 'Browse our equipment catalog and find what your project needs.',
  },
  {
    number: '02',
    title: 'Request a booking',
    description: 'Choose your rental dates and submit your booking request.',
  },
  {
    number: '03',
    title: 'Get the job done',
    description: 'Track your booking and manage your rental in one place.',
  },
];

function Navbar() {
  return (
    <nav className="navbar navbar-expand-lg equip-navbar">
      <div className="container">
        <a className="navbar-brand equip-brand" href="#">
          EQUIP<span>RENT</span>
          <small>RENTAL & MANAGEMENT</small>
        </a>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNavbar"
          aria-controls="mainNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="mainNavbar">
          <ul className="navbar-nav mx-auto align-items-lg-center gap-lg-4">
            <li className="nav-item">
              <a className="nav-link active" href="#">Home</a>
            </li>
            <li className="nav-item">
              <a className="nav-link" href="#equipment">Equipment</a>
            </li>
            <li className="nav-item">
              <a className="nav-link" href="#how-it-works">How it works</a>
            </li>
            <li className="nav-item">
              <a className="nav-link" href="#about">About</a>
            </li>
          </ul>

          <div className="navbar-actions d-flex flex-column flex-lg-row gap-2 mt-3 mt-lg-0">
            <a href="/login" className="btn btn-login">Log in</a>
            <a href="/register" className="btn btn-industrial">
              Get started <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </div>
    </nav>
  );
}

function Hero() {
  return (
    <section className="industrial-hero">
      <div className="hero-grid-overlay" />

      <div className="container hero-content">
        <div className="row align-items-center">
          <div className="col-lg-7">
            <div className="hero-eyebrow">
              <span className="eyebrow-line" />
              EQUIPMENT RENTAL. MADE EFFICIENT.
            </div>

            <h1>
              POWER YOUR
              <br />
              PROJECTS.
              <br />
              <span>RENT SMARTER.</span>
            </h1>

            <p className="hero-description">
              The equipment you need. The flexibility you want.
              Discover, rent and manage equipment through one
              reliable platform.
            </p>

            <div className="hero-actions">
              <a href="#equipment" className="btn btn-industrial btn-lg">
                Explore equipment <span aria-hidden="true">↗</span>
              </a>
              <a href="#how-it-works" className="hero-secondary-link">
                Discover how it works <span aria-hidden="true">→</span>
              </a>
            </div>

            <div className="hero-trust-line">
              <span>BUILT FOR PROJECTS</span>
              <span className="trust-divider" />
              <span>DESIGNED FOR EFFICIENCY</span>
            </div>
          </div>

          <div className="col-lg-5 mt-5 mt-lg-0">
            <div className="hero-image-frame">
              <img
                src="https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1100&q=85"
                alt="Construction worksite with industrial equipment"
              />
              <div className="image-shade" />

              <div className="hero-image-label">
                <span className="label-square" />
                EQUIPMENT THAT WORKS AS HARD AS YOU DO
              </div>

              <div className="hero-image-index">
                <span>01</span> / EQUIPRENT
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="hero-bottom-bar">
        <div className="container d-flex justify-content-between">
          <span>RENT. MANAGE. ACHIEVE.</span>
          <span>BUILT FOR THE WORK AHEAD.</span>
        </div>
      </div>
    </section>
  );
}

function Categories() {
  return (
    <section id="equipment" className="categories-section">
      <div className="container">
        <div className="section-topline">
          <span className="section-kicker">WHAT YOU NEED, ALL IN ONE PLACE</span>
          <span className="section-number">01 / EQUIPMENT</span>
        </div>

        <div className="row align-items-end mb-5">
          <div className="col-lg-8">
            <h2 className="section-title">
              EQUIPMENT FOR
              <br />
              <span>EVERY PROJECT.</span>
            </h2>
          </div>
          <div className="col-lg-4">
            <p className="section-intro">
              Explore equipment categories and find the right tools
              and machinery for the job.
            </p>
          </div>
        </div>

        <div className="row g-4">
          {categories.map((category) => (
            <div className="col-md-4" key={category.number}>
              <article className="category-card h-100">
                <div className="category-card-top">
                  <span>{category.number}</span>
                  <span className="category-icon" aria-hidden="true">
                    {category.icon}
                  </span>
                </div>

                <div>
                  <h3>{category.title}</h3>
                  <p>{category.description}</p>
                  <Link
                    to={category.category ? `/equipment?category=${category.category}` : '/equipment'}
                    className="category-link"
                  >
                    Explore category <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="how-section">
      <div className="container">
        <div className="section-topline light-topline">
          <span className="section-kicker">A SIMPLER WAY TO RENT</span>
          <span className="section-number">02 / THE PROCESS</span>
        </div>

        <div className="row mb-5">
          <div className="col-lg-8">
            <h2 className="section-title light-title">
              FROM SEARCH
              <br />
              <span>TO WORKSITE.</span>
            </h2>
          </div>
        </div>

        <div className="row g-4">
          {steps.map((step) => (
            <div className="col-md-4" key={step.number}>
              <article className="process-card h-100">
                <span className="process-number">{step.number}</span>
                <div className="process-line" />
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function About({ loggedIn }) {
  return (
    <section id="about" className="about-section">
      <div className="container">
        <div className="about-panel">
          <div>
            <span className="section-kicker">BUILT AROUND YOUR WORK</span>
            <h2>
              LESS TIME MANAGING.
              <br />
              <span>MORE TIME BUILDING.</span>
            </h2>
            <p>
              EquipRent brings equipment discovery, rental bookings
              and equipment management together in one platform.
            </p>
          </div>

          {loggedIn ? (
            <Link to="/equipment" className="btn btn-industrial btn-lg">
              Browse equipment <span aria-hidden="true">↗</span>
            </Link>
          ) : (
            <a href="/register" className="btn btn-industrial btn-lg">
              Get started <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="equip-footer">
      <div className="container">
        <div className="row gy-4 align-items-center">
          <div className="col-md-6">
            <a className="footer-brand" href="#">
              EQUIP<span>RENT</span>
            </a>
            <p>Equipment rental and management services.</p>
          </div>

          <div className="col-md-6 text-md-end">
            <a href="#equipment">Equipment</a>
            <a href="#how-it-works">How it works</a>
            <a href="#about">About</a>
          </div>
        </div>

        <div className="footer-bottom">
          © {new Date().getFullYear()} EquipRent. All rights reserved.
        </div>
      </div>
    </footer>
  );
}

function Home({ loggedIn = false }) {
  return (
    <>
      {!loggedIn && <Navbar />}
      <main>
        <Hero />
        <Categories />
        <HowItWorks />
        <About loggedIn={loggedIn} />
      </main>
      <Footer />
    </>
  );
}

export default Home;
