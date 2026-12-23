// The words for everything that happens in a match.
import { esc } from './ui.js';
import { yards, corner } from './viz.js';
import { ROLES } from './control.js';
import { N } from './matchday.js';
import { AMBIENT } from './incidents.js';

export const SHOUT = {
  encourage: 'Encourage',
  demand: 'Demand more',
  stuckin: 'Get stuck in',
  calm: 'Stay calm',
  long: 'Shoot from distance',
};
const pickT = (e, l) => l[(e.m * 7 + (e.p || 0)) % l.length];
export function say(e, M) {
  const t = M.s[e.s];
  const p = esc(N(e.p));
  const a = e.a ? esc(N(e.a)) : '';
  const tn = esc(t?.name || '');
  const g = e.g ? esc(N(e.g)) : 'the goalkeeper';
  const far = e.l?.k === 'long' ? yards(e.l) : 0;
  switch (e.t) {
    case 'amb':
      return AMBIENT[e.k];
    case 'var':
      return `${p} puts it in the net and ${tn} celebrate, but the video check rules it out. ${{ offside: 'Offside by a toe.', foul: 'There was a foul in the build-up.', hand: 'It came off his arm.' }[e.k]}`;
    case 'fine':
      return `${p} takes a knock but can carry on.`;
    case 'goal':
      return (
        (e.k === 'og'
          ? `Own goal! ${p} turns it into the wrong net and ${tn} benefit.`
          : far
            ? `${pickT(e, [`Unbelievable! ${p} scores from ${far} yards for ${tn}! It flew into the ${corner(e.l)}.`, `From ${far} yards! ${p} hits it and nobody moves. ${tn} score, ${corner(e.l)}.`, `Hit it, they said, and he did. ${p} scores for ${tn} from ${far} yards.`])}`
            : e.k === 'pen'
              ? `Goal! ${p} scores the penalty for ${tn}${e.l ? `, ${corner(e.l)}` : ''}.`
              : e.l && yards(e.l) >= 25
                ? `What a goal! ${p} scores for ${tn} from ${yards(e.l)} yards, into the ${corner(e.l)}.`
                : e.l?.b === 'h'
                  ? `Goal for ${tn}! ${a ? `${a} delivers and ` : ''}${p} heads it in from ${yards(e.l)} yards.`
                  : `${pickT(e, [`Goal for ${tn}! ${p} finishes${a ? ` after good work from ${a}` : ' on his own'}`, `Goal! ${a ? `${a} picks out ${p}, who scores` : `${p} makes the chance himself and scores`} for ${tn}`, `${p} scores for ${tn}${a ? `, set up by ${a}` : ''}`])}${e.l ? `, a ${e.l.b === 'l' ? 'left' : 'right'}-footed finish from ${yards(e.l)} yards into the ${corner(e.l)}` : ''}.`) +
        ` ${e.sc.join('–')}.`
      );
    case 'save':
      return e.k === 'pen'
        ? `Penalty saved! ${g} denies ${p}.`
        : far
          ? pickT(e, [
              `${p} lets fly from ${far} yards. ${g} tips it away at full stretch.`,
              `${p} tries it from ${far} yards. ${g} has to work for that one.`,
              `A rocket from ${p}, ${far} yards out, and ${g} gets behind it.`,
            ])
          : e.x > 0.22
            ? `Big chance! ${p} is through${e.l ? `, ${yards(e.l)} yards out` : ''}, but ${g} makes a superb save.`
            : pickT(e, [
                `${p} shoots${e.l ? ` from ${yards(e.l)} yards` : ''}, ${g} saves.`,
                `${a ? `${a} finds ${p}, but ` : `${p} tries his luck, but `}${g} is equal to it.`,
                `${g} holds a ${e.l?.b === 'h' ? 'header' : 'shot'} from ${p}.`,
              ]);
    case 'miss': {
      if (e.k === 'pen') return `${p} misses the penalty!`;
      const w = e.l?.b === 'h' ? 'header' : 'shot';
      const o = e.l?.o;
      const y = e.l ? ` from ${yards(e.l)} yards` : '';
      if (far) {
        return o === 'post'
          ? `Off the woodwork from ${far} yards! ${p} was inches away.`
          : o === 'block'
            ? `${p} shapes to shoot from ${far} yards, but it is charged down.`
            : pickT(e, [
                `${p} has a go from ${far} yards. It goes ${o === 'over' ? 'over the bar' : 'wide'}.`,
                `${far} yards out and ${p} fancies it. ${o === 'over' ? 'Row Z.' : 'Just wide.'}`,
              ]);
      }
      return o === 'post'
        ? `Off the post! ${p} is so close${y} for ${tn}.`
        : e.x > 0.22
          ? `What a miss! ${p} should have scored${y} for ${tn}.`
          : o === 'block'
            ? `${a ? `${a} sets up ${p}, whose ${w}` : `A ${w} from ${p}`} is blocked.`
            : `${p}’s ${w}${y} goes ${o === 'over' ? 'over the bar' : 'wide'}.`;
    }
    case 'pen':
      return `Penalty to ${tn}! ${p} will take it.`;
    case 'talk':
      return e.m ? 'You speak to the players at half-time.' : 'You give your team talk.';
    case 'shout':
      return `From the touchline: ${SHOUT[e.k].toLowerCase()}.`;
    case 'yel':
      return `Yellow card for ${p} (${tn}).`;
    case 'red':
      return e.k === 'second'
        ? `Second yellow! ${p} is sent off. ${tn} are a player short.`
        : `Straight red card for ${p}! ${tn} are a player short.`;
    case 'inj':
      return e.k === 'worse'
        ? `${p} tries to run it off and goes straight back down. That is worse than it looked.`
        : `${p} is hurt and cannot continue for ${tn}.`;
    case 'sub':
      return `${tn} change: ${p} on, ${esc(N(e.o))} off.`;
    case 'ht':
      return `Half-time: ${esc(M.s[0].name)} ${e.sc.join('–')} ${esc(M.s[1].name)}.`;
    case 'et':
      return `Level ${M.agg ? 'on aggregate ' : ''}after ninety minutes. There will be extra time.`;
    case 'so':
      return 'Still level. It will be decided on penalties.';
    case 'sk': {
      const w = e.ok ? 'scores' : e.l?.o === 'save' ? 'is denied by the goalkeeper' : 'misses the target';
      return `Shootout: ${p} ${w} for ${tn}. ${e.so.join('–')}.`;
    }
    case 'tac':
      return `${tn} change their approach.`;
    case 'mom':
      return `${esc(e.ti)}. ${esc(e.w)}`;
    case 'ace':
      return `You play your ace: ${esc(e.o)}.`;
    case 'call':
      return `${e.au ? 'Your assistant’s call' : 'Your call'}: ${esc(e.o)}.`;
    case 'role':
      return e.k ? `${p} has a new job: ${ROLES[e.k][0].toLowerCase()}.` : `${p} goes back to his normal game.`;
    case 'aitac':
      return e.k === 'push' ? `${tn} push more players forward.` : `${tn} drop deeper to protect the lead.`;
  }
  return '';
}
