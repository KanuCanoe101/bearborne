// All Step 9B sound effect recipes, grouped by topic. The sound list, file
// names, game mix levels, and game mappings live in data/sfx.json.
import { MOVE_RECIPES } from './sfx/recipes-move.js';
import { SHIELD_RECIPES } from './sfx/recipes-shield.js';
import { ENEMY_RECIPES } from './sfx/recipes-enemy.js';
import { WORLD_RECIPES } from './sfx/recipes-world.js';
import { EXTRA_RECIPES } from './sfx/recipes-extra.js';

export const RECIPES = {
  ...MOVE_RECIPES,
  ...SHIELD_RECIPES,
  ...ENEMY_RECIPES,
  ...WORLD_RECIPES,
  ...EXTRA_RECIPES
};
