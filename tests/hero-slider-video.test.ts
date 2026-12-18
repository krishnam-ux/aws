import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Hero Slider: Legacy landscape video player and assets are removed', () => {
  const legacyClip = path.join(process.cwd(), 'public', 'videos', 'community-highlights.mp4');
  assert.equal(fs.existsSync(legacyClip), false, 'Legacy landscape clip should remain removed');

  const portraitClip = path.join(process.cwd(), 'public', 'videos', 'portrait', 'community-moments-1.mp4');
  assert.ok(fs.existsSync(portraitClip), 'Uploaded portrait clip 1 should exist in public/videos/portrait/');
  assert.ok(fs.statSync(portraitClip).size > 100000, 'Portrait clip 1 should be a valid non-empty media file');

  const portraitClip2 = path.join(process.cwd(), 'public', 'videos', 'portrait', 'community-moments-2.mp4');
  assert.ok(fs.existsSync(portraitClip2), 'Uploaded portrait clip 2 should exist in public/videos/portrait/');
  assert.ok(fs.statSync(portraitClip2).size > 100000, 'Portrait clip 2 should be a valid non-empty media file');

  const portraitClip3 = path.join(process.cwd(), 'public', 'videos', 'portrait', 'community-moments-3.mp4');
  assert.ok(fs.existsSync(portraitClip3), 'Uploaded portrait clip 3 should exist in public/videos/portrait/');
  assert.ok(fs.statSync(portraitClip3).size > 100000, 'Portrait clip 3 should be a valid non-empty media file');

  const heroPath = path.join(process.cwd(), 'src', 'components', 'HeroSlider.tsx');
  const heroContent = fs.readFileSync(heroPath, 'utf8');

  assert.equal(heroContent.includes('HeroVideoModal'), false, 'Legacy landscape modal should be removed');
  assert.equal(heroContent.includes('SlideVideoPlayer'), false, 'Legacy landscape player should be removed');
  assert.equal(heroContent.includes('aspect-[1.25/1]'), false, 'Legacy landscape aspect container should be removed');
  assert.equal(heroContent.includes('community-highlights.mp4'), false, 'Legacy mp4 reference should be removed');
});

test('Portrait Video Showcase: 9:16 frame, placeholders, multi-video gallery & player controls', () => {
  const portraitPath = path.join(process.cwd(), 'src', 'components', 'PortraitVideoShowcase.tsx');
  assert.ok(fs.existsSync(portraitPath), 'PortraitVideoShowcase component must exist');

  const content = fs.readFileSync(portraitPath, 'utf8');

  // 9:16 aspect ratio & no cropping/stretching video sizing
  assert.ok(content.includes('aspect-[9/16]'), 'Must enforce 9:16 portrait aspect ratio');
  assert.ok(content.includes('object-contain'), 'Must size video cleanly with object-contain without cropping');

  // Required placeholder strings
  assert.ok(content.includes('Community Moments'), 'Must include "Community Moments" placeholder');
  assert.ok(
    content.includes('Real experiences. Real learning. Real community.'),
    'Must include tagline "Real experiences. Real learning. Real community."'
  );

  // Future multi-video gallery readiness
  assert.ok(content.includes('PORTRAIT_VIDEO_GALLERY'), 'Must expose multi-video gallery configuration');
  assert.ok(content.includes('AWS RE:INVENT'), 'Must include AWS re:Invent slot');

  // Controls
  assert.ok(content.includes('togglePlay'), 'Should support play/pause');
  assert.ok(content.includes('toggleMute'), 'Should support mute/unmute');
  assert.ok(content.includes('toggleFullscreen'), 'Should support fullscreen');
  assert.ok(content.includes('handleSeek'), 'Should support seeking');
});

test('Hero Slider: Preserves existing carousel accessibility and reduced motion', () => {
  const heroPath = path.join(process.cwd(), 'src', 'components', 'HeroSlider.tsx');
  const heroContent = fs.readFileSync(heroPath, 'utf8');

  assert.ok(heroContent.includes('PortraitVideoShowcase'), 'Should render PortraitVideoShowcase');
  assert.ok(heroContent.includes('prefers-reduced-motion'), 'Should respect prefers-reduced-motion');
  assert.ok(heroContent.includes('aria-roledescription="carousel"'), 'Should have proper carousel ARIA role');
  assert.ok(heroContent.includes('role="region"'), 'Should have region role');
  assert.ok(heroContent.includes('visibilitychange'), 'Should pause when tab is hidden');
});
