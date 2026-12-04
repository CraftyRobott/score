import type { CSSProperties, ReactNode } from "react";
import type { Game } from "../types";
import type { LayoutDocument, LayoutNode, LayoutStyle } from "./types";

export interface MenuRenderContext {
  data: Record<string, unknown>;
  actions?: Record<string, (...args: unknown[]) => void>;
  theme: "light" | "dark";
  customComponents?: Record<string, (node: LayoutNode, context: MenuRenderContext) => ReactNode>;
}

function readPath(source: unknown, path?: string): unknown {
  if (!path) return undefined;
  return path.split(".").reduce<unknown>((value, key) => {
    if (value === null || typeof value !== "object") return undefined;
    return (value as Record<string, unknown>)[key];
  }, source);
}

function resolveValue(value: unknown, tokens: Record<string, string>): unknown {
  if (typeof value !== "string") return value;
  const match = value.match(/^token\.([\w-]+)$/);
  return match ? tokens[match[1]] ?? value : value;
}

function toCss(style: LayoutStyle | undefined, tokens: Record<string, string>): CSSProperties {
  if (!style) return {};
  const resolved = Object.fromEntries(Object.entries(style).map(([key, value]) => [key, resolveValue(value, tokens)]));
  const css: CSSProperties = {};
  if (typeof resolved.width === "number") css.width = resolved.width;
  else if (resolved.width === "fill") css.width = "100%";
  else if (resolved.width === "auto") css.width = "auto";
  if (typeof resolved.height === "number") css.height = resolved.height;
  else if (resolved.height === "fill") css.height = "100%";
  if (typeof resolved.minWidth === "number") css.minWidth = resolved.minWidth;
  if (typeof resolved.minHeight === "number") css.minHeight = resolved.minHeight;
  if (typeof resolved.padding === "number" || typeof resolved.padding === "string") css.padding = resolved.padding as CSSProperties["padding"];
  if (Array.isArray(resolved.padding)) css.padding = resolved.padding.map(Number).join("px ") + "px";
  if (typeof resolved.gap === "number") css.gap = resolved.gap;
  if (typeof resolved.background === "string") css.background = resolved.background;
  if (typeof resolved.color === "string") css.color = resolved.color;
  if (typeof resolved.borderColor === "string") css.borderColor = resolved.borderColor;
  if (typeof resolved.borderWidth === "number") css.borderWidth = resolved.borderWidth;
  if (typeof resolved.radius === "number") css.borderRadius = resolved.radius;
  if (typeof resolved.fontSize === "number") css.fontSize = resolved.fontSize;
  if (typeof resolved.fontWeight === "number" || typeof resolved.fontWeight === "string") css.fontWeight = resolved.fontWeight as CSSProperties["fontWeight"];
  if (resolved.textAlign === "left" || resolved.textAlign === "center" || resolved.textAlign === "right") css.textAlign = resolved.textAlign;
  if (resolved.direction === "row" || resolved.direction === "column") css.flexDirection = resolved.direction;
  if (resolved.align === "start" || resolved.align === "center" || resolved.align === "end" || resolved.align === "stretch") css.alignItems = ({start:"flex-start",center:"center",end:"flex-end",stretch:"stretch"})[resolved.align];
  if (resolved.justify === "start" || resolved.justify === "center" || resolved.justify === "end" || resolved.justify === "between") css.justifyContent = ({start:"flex-start",center:"center",end:"flex-end",between:"space-between"})[resolved.justify];
  return css;
}

function TeamScore({ game, side }: { game: Game; side: "home" | "away" }) {
  const team = game[side];
  return <div className="team-row">
    <div className="team-identity"><div className="team-mark">{team.abbreviation.slice(0, 3)}</div>
      <span className="team-name">{team.rank ? <span className="rank">#{team.rank}</span> : null}{team.name}</span>
    </div>
    <span className={`team-score ${team.winner && game.status === "final" ? "winning-score" : ""}`}>{team.score ?? "—"}</span>
  </div>;
}

function GameCard({ game, context, style }: { game: Game; context: MenuRenderContext; style?: CSSProperties }) {
  const favoriteTeams = context.data.favoriteTeams as string[] | undefined;
  const favorite = Boolean(favoriteTeams?.includes(game.home.name) || favoriteTeams?.includes(game.away.name));
  const contextLabel = game.status === "upcoming"
    ? (game.startTime || game.statusText)
    : "Box score";
  return <article className="game-card" style={style} onClick={() => context.actions?.selectGame?.(game)}>
    <div className="game-card-top"><div className="game-meta">
      {game.conference && <span className="conference">{game.conference}</span>}
      <span className={`game-status ${game.status}`}>{game.status === "live" && <span className="live-dot" />}{game.statusText}</span>
    </div>
    <button className={`icon-button favorite-button ${favorite ? "is-favorite" : ""}`} onClick={event => { event.stopPropagation(); context.actions?.toggleFavorite?.(game); }} aria-label="Toggle favorite">♥</button></div>
    <div className="game-main"><div className="teams"><TeamScore game={game} side="away"/><TeamScore game={game} side="home"/></div>
      <div className="game-context">
        {game.status === "live" ? (
          <>
            <span>{game.period || "In progress"}</span>
            {game.clock ? <span>{game.clock}</span> : null}
          </>
        ) : <span>{contextLabel}</span>}
      </div>
    </div>
    {game.isDemo && <div className="demo-note">SAMPLE GAME · NOT A REAL SCORE</div>}
  </article>;
}

function RenderNode({ node, context, tokens }: { node: LayoutNode; context: MenuRenderContext; tokens: Record<string,string> }): ReactNode {
  if (node.visible === false) return null;
  if (node.type === "custom") {
    const component = node.props?.component;
    return typeof component === "string" ? context.customComponents?.[component]?.(node, context) ?? null : null;
  }
  const style = toCss(node.style, tokens);
  const children = node.children?.map(child => <RenderNode key={child.id} node={child} context={context} tokens={tokens}/>);
  const value = node.binding ? readPath(context.data, node.binding) : undefined;
  switch (node.type) {
    case "screen":
    case "container":
    case "stack":
      return <div data-layout-id={node.id} data-layout-type={node.type} style={{display:"flex", flexDirection:style.flexDirection || "column", ...style}}>{children}</div>;
    case "grid":
      return <div data-layout-id={node.id} style={{display:"grid", gridTemplateColumns: typeof node.props?.columns === "string" ? node.props.columns : "repeat(auto-fit,minmax(220px,1fr))", ...style}}>{children}</div>;
    case "text":
      return <div data-layout-id={node.id} style={style}>{node.text ?? (value == null ? "" : String(value))}</div>;
    case "image":
      return <img data-layout-id={node.id} src={String(node.props?.src ?? value ?? "")} alt={String(node.props?.alt ?? node.name)} style={{objectFit:"contain", ...style}}/>;
    case "button":
      return <button data-layout-id={node.id} style={style} onClick={() => { const action=node.props?.action; if(typeof action==="string") context.actions?.[action]?.(); }}>{node.text ?? node.name}</button>;
    case "navigation":
    case "tabs": {
      const items = Array.isArray(value) ? value : [];
      const selected = node.props?.selectedBinding ? readPath(context.data, String(node.props.selectedBinding)) : undefined;
      return <div data-layout-id={node.id} style={{display:"flex", flexDirection:"row", gap:style.gap ?? 6, ...style}}>
        {items.map((item,index) => {
          const record = item as Record<string,unknown>;
          const id = String(record.id ?? record.value ?? index);
          const label = String(record.label ?? record.name ?? id);
          return <button key={id} className={String(selected)===id ? "sport-tab active" : "sport-tab"} onClick={() => { const action=node.props?.onSelect; if(typeof action==="string") context.actions?.[action]?.(record.id ?? record.value); }}>{label}</button>;
        })}
      </div>;
    }
    case "scoreboard-list": {
      const games = Array.isArray(value) ? value as Game[] : [];
      return <div data-layout-id={node.id} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:12,...style}}>{games.map(game=><GameCard key={game.id} game={game} context={context} style={toCss(node.itemStyle, tokens)}/>)}</div>;
    }
    case "game-card": {
      const game = value as Game | undefined;
      return game ? <GameCard game={game} context={context}/> : null;
    }
    case "team-score": {
      const game = value as Game | undefined;
      const side = node.props?.side === "home" ? "home" : "away";
      return game ? <TeamScore game={game} side={side}/> : null;
    }
    default:
      return <div data-layout-id={node.id} style={style}>{children}</div>;
  }
}

export function MenuRenderer({ document, data, actions, theme, customComponents }: MenuRenderContext & { document: LayoutDocument }) {
  const tokens = document.themes[theme].tokens;
  const context: MenuRenderContext = { data, actions, theme, customComponents };
  return <div className="menu-renderer" data-layout-document={document.id} data-layout-version={document.schemaVersion}>
    <RenderNode node={document.root} context={context} tokens={tokens}/>
  </div>;
}
