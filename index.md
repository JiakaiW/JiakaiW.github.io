---
layout: dot-home
title: Home
---

<!-- ══════════════ TOPNAV ══════════════ -->
<nav class="topnav">
  <div class="wrap">
    <a class="brand" href="#top"><span class="sq"></span>JW·</a>
    <div class="navlinks">
      <a href="#work">Work</a>
      <a href="{{ '/assets/Jiakai_resume.pdf' | asset_hash_versioned }}" target="_blank" rel="noopener">Resume</a>
      <button class="btn sm" id="theme-toggle" aria-label="Toggle light/dark theme">Invert_</button>
    </div>
  </div>
</nav>

<!-- ══════════════ HERO ══════════════ -->
<header class="hero" id="top">
  <div class="wrap hero-grid">
    <div>
      <div class="name-row">
        <div class="name-canvas" id="fig-name" data-name="JIAKAI WANG"></div>
        <span class="cursor" aria-hidden="true"></span>
      </div>
      <h1 class="visually-hidden" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Jiakai Wang</h1>
      <p class="role">Physics PhD — UW-Madison</p>
      <p class="thesis">Superconducting qubit design and hardware-aware quantum error correction.</p>

      <dl class="defs">
        <div>
          <dt>advisor</dt>
          <dd><a href="https://mvavilov.github.io/" target="_blank" rel="noopener">Prof. Maxim Vavilov ↗</a></dd>
        </div>
        <div>
          <dt>group</dt>
          <dd>Vavilov Group / Dept. of Physics</dd>
        </div>
        <div>
          <dt>status</dt>
          <dd><span class="blinker"></span>Open to summer 2027 internships</dd>
        </div>
      </dl>

      <p class="latest"><b>latest:</b> talk — selective darkening gate · APS March Meeting 2026</p>

      <div class="actions">
        <a class="btn primary" href="{{ '/assets/Jiakai_resume.pdf' | asset_hash_versioned }}" target="_blank">Resume_</a>
        <a class="btn" href="https://github.com/JiakaiW" target="_blank" rel="noopener">GitHub_</a>
        <a class="btn" href="https://www.linkedin.com/in/jiakaiW/" target="_blank" rel="noopener">LinkedIn_</a>
        <a class="btn" href="mailto:jwang2648@wisc.edu">Mail_</a>
      </div>
    </div>

    <aside class="card">
      <div class="card-head"><span>PORTRAIT.JPG</span><span class="num">GREYSCALE</span></div>
      <div class="portrait"><img src="/photo-grid/images/me.jpg" alt="Jiakai Wang"></div>
      <div class="card-foot">
        <div><span>LOC</span><span class="v">Madison, WI</span></div>
        <div><span>TZ</span><span class="v num">UTC−5</span></div>
        <div><span>UPTIME</span><span class="v num" id="uptime">—</span></div>
      </div>
    </aside>
  </div>
</header>

<!-- ══════════════ NOW ══════════════ -->
<div class="wrap">
  <div class="now">
    <h4>Now</h4>
    <p>Writing up two-qubit gate designs for fluxonium qubits, including CZ gates that work through
    fixed-frequency transmons. Preprints will be linked here as they are posted.</p>
  </div>
</div>

<!-- ══════════════ WORK ══════════════ -->
<section class="section wrap" id="work">
  <div class="sec-head">
    <div class="sec-left"><span class="sec-label">Work</span></div>
    <span class="sec-aside">papers, talks &amp; posters live on their cards</span>
  </div>
  <h2 class="sec-title"><span class="prompt">&gt;</span>Research, code, writing</h2>

  <div class="chips" role="group" aria-label="Filter cards">
    <button data-filter="research" aria-pressed="true">Research</button>
    <button data-filter="code" aria-pressed="false">Code</button>
    <button data-filter="tutorial" aria-pressed="false">Tutorials</button>
  </div>

  <div class="cards">
    {% for card in site.data.cards %}
    <article class="pcard" data-tag="{{ card.tag }}" {% unless card.tag == 'research' %}hidden{% endunless %}>
      <div class="thumb" data-glyph="{{ card.glyph }}"></div>
      <div class="p-body">
        <div class="p-row"><span class="p-title">{{ card.title }}</span><span class="p-tag">{{ card.tag }}</span></div>
        <div class="p-desc">{{ card.desc }}</div>
        {% if card.meta %}<div class="p-meta">{{ card.meta }}</div>{% endif %}
        <div class="p-links">
          {% if card.nolink %}
          <span class="nolink">{{ card.nolink }}</span>
          {% else %}
          {% for link in card.links %}
          <a href="{{ link.url }}" {% unless link.url contains site.url or link.url == '' or link.url contains '/tech-docs' %}target="_blank" rel="noopener"{% endunless %}>{{ link.label }}</a>
          {% endfor %}
          {% endif %}
        </div>
      </div>
    </article>
    {% endfor %}
  </div>
</section>

<!-- ══════════════ FOOTER ══════════════ -->
<footer class="footer">
  <div class="wrap">
    <span>© 2026 JIAKAI WANG</span>
    <span>PRINTED FROM ONE DOT GRID · NO COLOR USED ON THIS PAGE</span>
    <span class="num">MADISON, WI · UTC−5</span>
  </div>
</footer>
