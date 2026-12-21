// The routes of the controller, from operations/routes.json.
export class ApiRoutes {
  // forwarded: path of a forwarding route -> the parts below it that the
  // controller sends on. A route without an entry sends each path.
  constructor(routes, forwarded = {}) {
    this.routes = routes;
    this.forwarded = forwarded;
  }

  // Each of the methods has a route for the path.
  has(methods, path) {
    return methods.length > 0 && methods.every((method) => this.find(method, path));
  }

  find(method, path) {
    const parts = path.split("?")[0].split("/");
    const matches = [];
    for (const route of this.routes) {
      const pattern = route.path.split("/");
      if (!ApiRoutes.matches(pattern, parts) ||
          this.forwarded[route.path]?.includes(parts[pattern.length - 1]) === false) {
        continue;
      }
      const forwarded = pattern.at(-1) === "{path*}";
      const rank = pattern.map((part) => part === "{path*}" ? "1" : part.startsWith("{") ? "2" : "3").join("");
      matches.push({ route, forwarded, rank });
    }

    // Core tries the most specific direct routes first, then the most specific
    // forwarding routes. If the direct path has no route for this method, it
    // can still be forwarded.
    for (const forwarded of [false, true]) {
      const group = matches.filter((match) => match.forwarded === forwarded);
      const best = group.reduce((rank, match) => match.rank > rank ? match.rank : rank, "");
      const match = group.find(({ route, rank }) => rank === best &&
        (route.method === "*" || route.method === method));
      if (match) return match.route;
    }
  }

  // An unknown value (ANY) is right only for a parameter of the route. It can
  // not take the place of a fixed part, for example an action.
  static matches(pattern, parts) {
    const rest = pattern.at(-1) === "{path*}";
    if (rest ? parts.length < pattern.length - 1 : parts.length !== pattern.length) {
      return false;
    }
    return pattern.slice(0, rest ? -1 : undefined).every((item, index) =>
      item === parts[index] ||
      (item.startsWith("{") && parts[index] !== ""));
  }
}
