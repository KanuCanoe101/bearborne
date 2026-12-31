// Loads the copied bear sprite sheets. No sprite is drawn or modified in code.
export class AssetStore {
  constructor(animations, basePath = 'assets/bears') {
    this.animations = animations;
    this.basePath = basePath;
    this.cache = new Map();   // "bear/direction/action" -> HTMLImageElement
    this.loading = new Map(); // "bear/direction/action" -> Promise<HTMLImageElement>
  }

  url(bear, direction, action) {
    return `${this.basePath}/${bear}/animations/${direction}/${action}.png`;
  }

  loadImage(bear, direction, action) {
    const key = `${bear}/${direction}/${action}`;
    if (this.cache.has(key)) return Promise.resolve(this.cache.get(key));
    if (this.loading.has(key)) return this.loading.get(key);

    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.cache.set(key, img);
        this.loading.delete(key);
        resolve(img);
      };
      img.onerror = () => {
        this.loading.delete(key);
        reject(new Error(`Sprite sheet failed to load: ${this.url(bear, direction, action)}`));
      };
      img.src = this.url(bear, direction, action);
    });
    this.loading.set(key, promise);
    return promise;
  }

  preloadBear(bear, actions = null) {
    const names = actions ?? Object.keys(this.animations.actions);
    const jobs = [];
    for (const action of names) {
      for (const direction of ['east', 'west']) {
        jobs.push(this.loadImage(bear, direction, action));
      }
    }
    return Promise.all(jobs);
  }

  preloadBears(bears, actions = null) {
    return Promise.all(bears.map((bear) => this.preloadBear(bear, actions)));
  }

  // Synchronous lookup for the renderer. Returns null while a sheet is loading.
  get(bear, direction, action) {
    return this.cache.get(`${bear}/${direction}/${action}`) ?? null;
  }
}
