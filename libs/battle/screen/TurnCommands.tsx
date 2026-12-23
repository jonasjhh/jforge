import {
  canUseNow,
  itemsFor,
  skillVictims,
  type BattleState,
  type Command,
  type Unit,
} from "../engine";
import { mpPrice } from "../engine/shapeshift";
import { rowHint, skillCost } from "./labels";
import { ModeTabs } from "./ModeTabs";
import { SkillPrompt } from "./SkillPrompt";
import type { Menu } from "./turnMenu";

interface TurnCommandsProps {
  state: BattleState;
  /** The unit whose turn it is. */
  active: Unit;
  menu: Menu;
  choose: (menu: Menu) => void;
  command: (command: Command) => void;
}

/**
 * What the player can do on a unit's turn: the mode tabs, and the hint and
 * buttons of the chosen mode, skill list or skill.
 */
export function TurnCommands({
  state,
  active,
  menu,
  choose,
  command,
}: TurnCommandsProps) {
  const items = itemsFor(state, active);
  return (
    <>
      <ModeTabs
        mode={
          menu.kind !== "skill" ? menu.kind : menu.item ? "items" : "skills"
        }
        hasSkills={active.skills.length > 0}
        itemsLeft={state.items.length > 0 ? items.length : undefined}
        onChoose={(kind) => choose({ kind })}
      />

      {menu.kind === "attack" && (
        <p>
          <strong>{active.name}</strong>'s turn ({active.weapon.name}
          {rowHint(active)}) — tap a highlighted enemy.
        </p>
      )}

      {menu.kind === "move" && (
        <p>
          <strong>{active.name}</strong> — tap a highlighted cell to step there.{" "}
          <span className="muted">Moving costs half a turn.</span>
        </p>
      )}

      {(menu.kind === "attack" || menu.kind === "move") && (
        <div className="command-list">
          <button
            type="button"
            className="command"
            title="Halve the hits you take until your next turn"
            onClick={() => command({ type: "defend" })}
          >
            Defend
          </button>
          <button
            type="button"
            className="command"
            title="Do nothing now and act again sooner"
            onClick={() => command({ type: "wait" })}
          >
            Wait
          </button>
        </div>
      )}

      {menu.kind === "skills" && (
        <>
          <p>
            <strong>{active.name}</strong> — choose a skill.{" "}
            <span className="muted">
              MP {active.mp}/{active.base.maxMp}
            </span>
          </p>
          <div className="skill-list">
            {active.skills.map((skill) => (
              <button
                key={skill.id}
                type="button"
                className="skill-option"
                disabled={!canUseNow(active, skill)}
                onClick={() => choose({ kind: "skill", skill, aim: null })}
              >
                <span className="skill-head">
                  <span className="skill-name">{skill.name}</span>
                  <span className="skill-cost">
                    {skillCost(skill, mpPrice(active, skill))}
                  </span>
                </span>
                <span className="skill-description">{skill.description}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {menu.kind === "items" && (
        <>
          <p>
            <strong>{active.name}</strong> — choose an item. It takes the turn.
          </p>
          <div className="skill-list">
            {items.map(({ skill, count }) => (
              <button
                key={skill.id}
                type="button"
                className="skill-option"
                disabled={!canUseNow(active, skill)}
                onClick={() =>
                  choose({ kind: "skill", skill, aim: null, item: true })
                }
              >
                <span className="skill-head">
                  <span className="skill-name">{skill.name}</span>
                  <span className="skill-cost">×{count}</span>
                </span>
                <span className="skill-description">{skill.description}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {menu.kind === "skill" && (
        <>
          <SkillPrompt
            skill={menu.skill}
            aim={menu.aim}
            victims={
              menu.aim ? skillVictims(state, active, menu.skill, menu.aim) : []
            }
            casterSide={active.side}
            item={menu.item}
          />
          <div className="command-list">
            <button
              type="button"
              className="command"
              onClick={() => choose({ kind: menu.item ? "items" : "skills" })}
            >
              {menu.item ? "← Items" : "← Skills"}
            </button>
            {menu.aim && (
              <button
                type="button"
                className="command action"
                onClick={() =>
                  menu.aim &&
                  command(
                    menu.item
                      ? { type: "item", itemId: menu.skill.id, cell: menu.aim }
                      : {
                          type: "skill",
                          skillId: menu.skill.id,
                          cell: menu.aim,
                        },
                  )
                }
              >
                {menu.item ? "Use" : "Cast"}
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}
