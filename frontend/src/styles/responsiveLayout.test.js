import fs from 'node:fs';
import path from 'node:path';

describe('Responsive Layout Classes (UX-01)', () => {
  const indexCss = fs.readFileSync(path.join(process.cwd(), 'src/styles/index.css'), 'utf8');
  const aiJs = fs.readFileSync(path.join(process.cwd(), 'src/pages/AIAssistant.js'), 'utf8');
  const analyticsJs = fs.readFileSync(path.join(process.cwd(), 'src/components/AnalyticsCharts.js'), 'utf8');

  it('replaces fixed inline grids in AIAssistant and AnalyticsCharts with responsive CSS classes', () => {
    expect(aiJs).toContain('className="ai-main-layout"');
    expect(aiJs).not.toContain("gridTemplateColumns: '2fr 1fr'");

    expect(analyticsJs).toContain('className="health-score-layout"');
    expect(analyticsJs).toContain('className="health-metrics-grid"');
    expect(analyticsJs).not.toContain("gridTemplateColumns: '1fr 1fr'");

    expect(indexCss).toContain('.ai-main-layout');
    expect(indexCss).toContain('.health-score-layout');
    expect(indexCss).toContain('.health-metrics-grid');
    expect(indexCss).toMatch(/@media \(max-width: 768px\)[\s\S]*\.ai-main-layout[\s\S]*grid-template-columns:\s*1fr/);
    expect(indexCss).toMatch(/@media \(max-width: 480px\)[\s\S]*\.health-metrics-grid[\s\S]*grid-template-columns:\s*1fr/);
  });
});

