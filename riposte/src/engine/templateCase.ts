import type { HierarchicalNode } from './types'
import { createEmptyNode } from './tree'
import { withDomainType } from './nodeTypes'

function n(
  type: string | null, label: string, body: string | null = null,
  source: string | null = null, children: HierarchicalNode[] = [],
): HierarchicalNode {
  return withDomainType(createEmptyNode({ label, body, source, children }), type)
}

export function createTemplateCase(): { title: string; nodes: HierarchicalNode[] } {
  return {
    title: "Nuclear Weapons - Aff",
    nodes: [
      n("ld_value", "Kantian Deontology", "Groundwork of the Metaphysics of Morals", "Immanuel Kant", [
        n("ld_criterion", "The Categorical Imperative",
          "Act only according to that maxim whereby you can at the same time will that it should become a universal law.", null, [
          n("ld_observation", "The resolution has no action associated", "The Aff and Neg worlds are the same."),
          n("ld_definition", "Weapons are intended to harm",
            "This resolution does not cover nuclear technologies either as modes of energy production or as nonviolent tools.", null, [
            n("ld_evidence", "Merriam Webster: something used to injure, defeat, or destroy",
              "Something (such as a club, knife, or gun) used to injure, defeat, or destroy.", "Merriam Webster Dictionary"),
            n("ld_evidence", "Cambridge: any object used in fighting or war",
              "Any object used in fighting or war, such as a gun, bomb, knife, etc.", "Cambridge Dictionary"),
          ]),
          n("ld_contention", "Contention 1: Universality", null, null, [
            n("ld_claim", "The resolution must be evaluated universally",
              "Any suggestion that these weapons only be possessed by a limited number of states is inherently immoral.", null, [
              n("ld_warrant", "Weapons exist to cause harm, so possession is immoral",
                "As weapons teleologically exist to cause harm, possession is immoral."),
              n("ld_warrant", "Deterrence arguments fail universally",
                "Arguments of deterrence rely on states having a rational interest in not engaging in nuclear war; this does not apply to all groups."),
              n("ld_impact", "Limited possession is immoral; universal access means use",
                "Limiting possession to only some would be inherently immoral and universal access would mean many would use them."),
            ]),
          ]),
          n("ld_contention", "Contention 2: Humanity as Ends", null, null, [
            n("ld_claim", "Nuclear weapons treat human lives as means to an end",
              "Either by deterrence or by any other perceived benefit, possession treats human lives as a means to an end.", null, [
              n("ld_warrant", "Deterrence holds lives hostage for state benefit",
                "The possession of nuclear weapons treats human lives as a means to an end. Deterrence holds lives hostage not for their own sake but for the benefit of state actors."),
              n("ld_impact", "Claiming deterrence as moral is like holding neighbors at gunpoint",
                "Claiming that their usage as deterrence is moral is akin to claiming it is morally right to hold your neighbor at gunpoint."),
            ]),
          ]),
          n("ld_contention", "Contention 3: Autonomy", null, null, [
            n("ld_claim", "Nuclear weapons restrict autonomy",
              "Nuclear weapons restrict the autonomy of states, organizations, or people.", null, [
              n("ld_warrant", "Possession and potential for use is inherently coercive",
                "The mere possession and potential for their use is a coercive force against the entire world."),
              n("ld_impact", "Non-weapon uses fail to address coercive nature",
                "Claims that nuclear weapons could be used as tools are non-resolutional and fail to address the coercive nature that mere possession implies."),
            ]),
          ]),
        ]),
      ]),
    ],
  }
}
