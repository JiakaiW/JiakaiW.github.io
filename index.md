---
layout: dot-home
title: Home
---

<!-- ══════════════ HERO ══════════════ -->
<header class="hero" id="top">
  <div class="wrap hero-grid">
    <div>
      <div class="name-row">
        <div class="name-canvas" id="fig-name" data-name="JIAKAI WANG"></div>
        <span class="cursor" aria-hidden="true"></span>
      </div>
      <h1 class="visually-hidden" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Jiakai Wang</h1>
      <p class="role">Physics PhD — UW-Madison with <a href="https://mvavilov.github.io/" target="_blank" rel="noopener">Maxim Vavilov</a><a class="btn primary sm role-btn" href="{{ '/assets/Jiakai_resume.pdf' | asset_hash_versioned }}" target="_blank">Resume_</a></p>
      <p class="thesis">Designing scalable, hardware-efficient fluxonium QPUs keeps me up at night.</p>

    </div>

    <aside class="card">
      <div class="portrait"><img src="/photo-grid/images/me.jpg" alt="Jiakai Wang"></div>
    </aside>
  </div>
</header>

<!-- ══════════════ WORK ══════════════ -->
<section class="section wrap" id="work">
  <div class="sec-head">
    <div class="sec-left"><span class="sec-label">Work</span></div>
    <span class="sec-aside">papers, talks &amp; posters live on their cards</span>
  </div>
  <h2 class="sec-title"><span class="prompt">&gt;</span>Research</h2>

  <p class="lead">Three layers of one fluxonium processor.</p>

  <div class="stages">
    {% for st in site.data.stages %}{% assign sc = site.data.cards | where: "stage", st.id %}
    <div class="stage" style="--n: {{ sc.size }}">
      <div class="stage-head">
        <span class="stage-num">{{ st.num }}</span><span class="stage-title">{{ st.title }}</span>
        <p class="stage-line">{{ st.line }}</p>
      </div>
      <div class="cards stage-cards">
        {% for card in sc %}{% include pcard.html card=card %}{% endfor %}
      </div>
    </div>
    {% endfor %}
  </div>

  {% assign older = site.data.cards | where_exp: "c", "c.stage == nil" %}
  <details class="older" open>
    <summary><span class="caret">&gt;</span>Earlier projects and tutorials (from the era with less powerful AI)<span class="count">{{ older.size }} items</span></summary>
    <div class="cards">
      {% for card in older %}{% include pcard.html card=card %}{% endfor %}
    </div>
  </details>
</section>

<!-- ══════════════ FOOTER ══════════════ -->
<footer class="footer">
  <div class="wrap">
    <span>© 2026 JIAKAI WANG</span>
    <span class="foot-links">
      <a class="btn sm" href="https://github.com/JiakaiW" target="_blank" rel="noopener">GitHub_</a>
      <a class="btn sm" href="https://www.linkedin.com/in/jiakaiW/" target="_blank" rel="noopener">LinkedIn_</a>
      <a class="btn sm" href="mailto:jwang2648@wisc.edu">Mail_</a>
      <button class="btn sm" id="theme-toggle" aria-label="Toggle light/dark theme">Invert_</button>
    </span>
  </div>
</footer>
