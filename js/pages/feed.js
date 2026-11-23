// pages/feed.js
// Controller for feed.html. Loads demo data, checks the login,
// draws the shared page frame, then starts the feed and the simulator.

import { seed } from '../storage.js';
import { requireUser } from '../session.js';
import { shell } from '../components.js';
import { renderFeed } from '../feed.js';
import { setupSimulator } from '../simulator.js';

// Load demo data first. Without it, the feed would be empty.
await seed();

const user = requireUser();

if (user) {
  shell('feed', 'Home');

  renderFeed(document.getElementById('page-content'));

  const toggle = document.getElementById('simulator-toggle');
  if (toggle) {
    setupSimulator(toggle, document.getElementById('sim-status'));
  }
}