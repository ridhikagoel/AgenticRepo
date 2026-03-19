/**
 * South Indian Style Vedic Chart Renderer
 * Renders D1, D9, D10, D7, D2 charts as interactive SVG grids
 */

const ChartDisplay = (() => {
  'use strict';

  // South Indian chart: fixed sign positions in a 4×4 grid
  // [row][col] = sign number (0=Aries ... 11=Pisces)
  // -1 = center (empty cell)
  const GRID = [
    [11,  0,  1,  2],
    [10, -1, -1,  3],
    [ 9, -1, -1,  4],
    [ 8,  7,  6,  5],
  ];

  const PLANET_SHORT = {
    Sun: 'Su', Moon: 'Mo', Mercury: 'Me', Venus: 'Ve',
    Mars: 'Ma', Jupiter: 'Ju', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke',
  };

  const PLANET_CLASS = {
    Sun: 'sun-tag', Moon: 'moon-tag', Mercury: '', Venus: '',
    Mars: 'mars-tag', Jupiter: '', Saturn: 'sat-tag',
    Rahu: 'rahu-tag', Ketu: 'ketu-tag',
  };

  const SIGN_SHORT = ['Ar','Ta','Ge','Ca','Le','Vi','Li','Sc','Sa','Cp','Aq','Pi'];

  /**
   * Build and inject a South Indian chart into `container`
   * @param {HTMLElement} container
   * @param {Object} chartData — { planets: {Name: {signNum, house?, ...}}, ascendant: {signNum} }
   * @param {string} label — chart label (D1, D9, etc.)
   */
  function renderChart(container, chartData, label) {
    container.innerHTML = '';

    const ascSign = chartData.ascendant.signNum;

    // Build sign→planets map
    const signPlanets = {};
    for (const [name, p] of Object.entries(chartData.planets)) {
      const s = p.signNum !== undefined ? p.signNum : p.sign_num;
      if (s === undefined) continue;
      if (!signPlanets[s]) signPlanets[s] = [];
      signPlanets[s].push(name);
    }

    const wrapper = document.createElement('div');
    wrapper.style.display = 'flex';
    wrapper.style.flexDirection = 'column';
    wrapper.style.alignItems = 'center';
    wrapper.style.gap = '0.5rem';

    const grid = document.createElement('div');
    grid.className = 'vedic-chart';

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const signNum = GRID[r][c];
        const cell = document.createElement('div');

        if (signNum === -1) {
          cell.className = 'chart-cell empty-cell';
          if (r === 1 && c === 1) {
            // Center top-left — show chart label
            cell.style.display = 'flex';
            cell.style.alignItems = 'center';
            cell.style.justifyContent = 'center';
            cell.style.gridColumn = 'span 2';
            cell.style.gridRow = 'span 2';
            cell.style.background = 'rgba(7,7,26,0.8)';
            cell.style.border = '1px solid rgba(200,170,80,0.12)';

            const lbl = document.createElement('div');
            lbl.style.textAlign = 'center';
            lbl.innerHTML = `
              <div style="font-family:'Cinzel',serif;font-size:1.1rem;color:rgba(212,168,67,0.6);letter-spacing:0.1em;font-weight:600">${label}</div>
              <div style="font-size:0.65rem;color:rgba(144,144,181,0.5);margin-top:4px;letter-spacing:0.06em">SOUTH INDIAN</div>
            `;
            cell.appendChild(lbl);
          } else {
            // Skip merged cells
            continue;
          }
        } else {
          cell.className = 'chart-cell' + (signNum === ascSign ? ' has-asc' : '');

          // Sign abbreviation
          const signEl = document.createElement('div');
          signEl.className = 'cell-sign';
          signEl.textContent = SIGN_SHORT[signNum];
          cell.appendChild(signEl);

          // House number (relative to ascendant)
          const houseNum = ((signNum - ascSign + 12) % 12) + 1;
          const numEl = document.createElement('div');
          numEl.className = 'cell-num';
          numEl.textContent = houseNum;
          cell.appendChild(numEl);

          // Planets area
          const planetsArea = document.createElement('div');
          planetsArea.className = 'planets-area';

          // Ascendant marker
          if (signNum === ascSign) {
            const ascTag = document.createElement('span');
            ascTag.className = 'planet-tag asc-tag';
            ascTag.textContent = 'Asc';
            ascTag.title = 'Ascendant (Lagna)';
            planetsArea.appendChild(ascTag);
          }

          // Planets in this sign
          const planets = signPlanets[signNum] || [];
          for (const pName of planets) {
            const tag = document.createElement('span');
            const cls = PLANET_CLASS[pName] || '';
            tag.className = `planet-tag${cls ? ' ' + cls : ''}`;
            tag.textContent = PLANET_SHORT[pName] || pName.slice(0, 2);
            tag.title = pName;
            planetsArea.appendChild(tag);
          }

          cell.appendChild(planetsArea);
        }

        grid.appendChild(cell);
      }
    }

    const titleEl = document.createElement('div');
    titleEl.className = 'chart-title-label';
    titleEl.textContent = getChartName(label);

    wrapper.appendChild(grid);
    wrapper.appendChild(titleEl);
    container.appendChild(wrapper);
  }

  function getChartName(label) {
    const names = {
      D1: 'Lagna Chart (Rashi)',
      D9: 'Navamsha (D9)',
      D2: 'Hora (D2) — Wealth',
      D7: 'Saptamamsha (D7) — Children',
      D10: 'Dashamamsha (D10) — Career',
    };
    return names[label] || label;
  }

  /**
   * Render all divisional charts with tab switching
   */
  function renderAllCharts(container, divisionalCharts) {
    container.innerHTML = `
      <div class="chart-tabs" id="chart-tab-btns">
        <button class="chart-tab active" data-chart="D1">D1 — Lagna</button>
        <button class="chart-tab" data-chart="D9">D9 — Navamsha</button>
        <button class="chart-tab" data-chart="D10">D10 — Career</button>
        <button class="chart-tab" data-chart="D7">D7 — Children</button>
        <button class="chart-tab" data-chart="D2">D2 — Hora</button>
      </div>
      <div id="chart-display-area"></div>
    `;

    const displayArea = container.querySelector('#chart-display-area');

    function showChart(chartKey) {
      const data = divisionalCharts[chartKey];
      if (!data) return;
      renderChart(displayArea, data, chartKey);
    }

    // Set up tab clicks
    const tabs = container.querySelectorAll('.chart-tab');
    tabs.forEach(btn => {
      btn.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        btn.classList.add('active');
        showChart(btn.dataset.chart);
      });
    });

    // Show D1 by default
    showChart('D1');
  }

  return { renderChart, renderAllCharts };
})();
