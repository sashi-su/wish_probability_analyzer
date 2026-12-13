"use strict";

const MAX_SINGLE_PULLS = 1260;
const MAX_MIXED_PULLS = 2520;
const MAX_CHARACTER_COPIES = 7;
const MAX_WEAPON_COPIES = 5;
const DISTRIBUTION_TAIL_THRESHOLD = 0.0001;

const elements = {
    analysisMode: document.getElementById("analysis-mode"),
    singleSections: document.querySelectorAll(".single-analysis"),
    compositeSections: document.querySelectorAll(".composite-analysis"),
    wishType: document.getElementById("wish-type"),
    pityCount: document.getElementById("pity-count"),
    pityHelp: document.getElementById("pity-help"),
    guaranteed: document.getElementById("guaranteed"),
    guaranteedLabel: document.getElementById("guaranteed-label"),
    radianceField: document.getElementById("radiance-field"),
    radianceCount: document.getElementById("radiance-count"),
    fateField: document.getElementById("fate-field"),
    fatePoint: document.getElementById("fate-point"),
    pullCountLabel: document.getElementById("pull-count-label"),
    pullCount: document.getElementById("pull-count"),
    resourceToggle: document.getElementById("resource-toggle"),
    resourceDetails: document.getElementById("resource-details"),
    resourceFate: document.getElementById("resource-fate"),
    resourcePrimogem: document.getElementById("resource-primogem"),
    resourceCrystal: document.getElementById("resource-crystal"),
    resourceStarlight: document.getElementById("resource-starlight"),
    resourceExpectedStarlight: document.getElementById("resource-expected-starlight"),
    targetCount: document.getElementById("target-count"),
    targetCountHelp: document.getElementById("target-count-help"),
    distributionButton: document.getElementById("distribution-button"),
    timingButton: document.getElementById("timing-button"),
    distributionMessage: document.getElementById("distribution-message"),
    timingMessage: document.getElementById("timing-message"),
    distributionChartTitle: document.getElementById("distribution-chart-title"),
    timingChartTitle: document.getElementById("timing-chart-title"),
    distributionChartCard: document.getElementById("distribution-chart-card"),
    timingChartCard: document.getElementById("timing-chart-card"),
    mixedFirstType: document.getElementById("mixed-first-type"),
    mixedFirstH: document.getElementById("mixed-first-h"),
    mixedFirstHHelp: document.getElementById("mixed-first-h-help"),
    mixedFirstG: document.getElementById("mixed-first-g"),
    mixedFirstGLabel: document.getElementById("mixed-first-g-label"),
    mixedFirstSpecial: document.getElementById("mixed-first-special"),
    mixedFirstSpecialLabel: document.getElementById("mixed-first-special-label"),
    mixedFirstSpecialHelp: document.getElementById("mixed-first-special-help"),
    mixedFirstSpecialField: document.getElementById("mixed-first-special-field"),
    mixedFirstRadianceHelp: document.getElementById("mixed-first-radiance-help"),
    mixedFirstTarget: document.getElementById("mixed-first-target"),
    mixedFirstTargetHelp: document.getElementById("mixed-first-target-help"),
    mixedSecondType: document.getElementById("mixed-second-type"),
    mixedSecondH: document.getElementById("mixed-second-h"),
    mixedSecondHHelp: document.getElementById("mixed-second-h-help"),
    mixedSecondG: document.getElementById("mixed-second-g"),
    mixedSecondGLabel: document.getElementById("mixed-second-g-label"),
    mixedSecondSpecial: document.getElementById("mixed-second-special"),
    mixedSecondSpecialLabel: document.getElementById("mixed-second-special-label"),
    mixedSecondSpecialHelp: document.getElementById("mixed-second-special-help"),
    mixedSecondSpecialField: document.getElementById("mixed-second-special-field"),
    mixedSecondRadianceHelp: document.getElementById("mixed-second-radiance-help"),
    mixedSecondTarget: document.getElementById("mixed-second-target"),
    mixedSecondTargetHelp: document.getElementById("mixed-second-target-help"),
    mixedPullCountLabel: document.getElementById("mixed-pull-count-label"),
    mixedPullCount: document.getElementById("mixed-pull-count"),
    mixedResourceToggle: document.getElementById("mixed-resource-toggle"),
    mixedResourceDetails: document.getElementById("mixed-resource-details"),
    mixedResourceFate: document.getElementById("mixed-resource-fate"),
    mixedResourcePrimogem: document.getElementById("mixed-resource-primogem"),
    mixedResourceCrystal: document.getElementById("mixed-resource-crystal"),
    mixedResourceStarlight: document.getElementById("mixed-resource-starlight"),
    mixedResourceExpectedStarlight: document.getElementById("mixed-resource-expected-starlight"),
    mixedDistributionButton: document.getElementById("mixed-distribution-button"),
    mixedTimingButton: document.getElementById("mixed-timing-button"),
    mixedDistributionMessage: document.getElementById("mixed-distribution-message"),
    mixedTimingMessage: document.getElementById("mixed-timing-message"),
    mixedDistributionChartTitle: document.getElementById("mixed-distribution-chart-title"),
    mixedTimingChartTitle: document.getElementById("mixed-timing-chart-title"),
    mixedDistributionChartCard: document.getElementById("mixed-distribution-chart-card"),
    mixedTimingChartCard: document.getElementById("mixed-timing-chart-card"),
    segmentButtons: document.querySelectorAll(".segment-button"),
    axisButtons: document.querySelectorAll(".axis-segment-button"),
    zoomButtons: document.querySelectorAll(".zoom-segment-button")
};

let distributionChart = null;
let timingChart = null;
let mixedDistributionChart = null;
let mixedTimingChart = null;
let distributionCache = null;
let timingCache = null;
let mixedDistributionCache = null;
let mixedTimingCache = null;

const viewModes = {
    singleDistribution: "distribution",
    singleTiming: "cumulative",
    mixedDistribution: "distribution",
    mixedTiming: "cumulative"
};

const axisModes = {
    singleTiming: "pulls",
    mixedTiming: "pulls"
};

function characterFiveStarRate(h) {
    const t = h + 1;
    return t <= 73 ? 0.006 : Math.min(1, 0.006 + 0.06 * (t - 73));
}

function weaponFiveStarRate(h) {
    const t = h + 1;
    return t <= 62 ? 0.007 : Math.min(1, 0.007 + 0.07 * (t - 62));
}

function radianceRate(counter) {
    if (counter === 2) return 1 / 11;
    if (counter === 3) return 1;
    return 0;
}

function characterStateIndex(h, guaranteed, counter) {
    return ((h * 2 + guaranteed) * 4) + counter;
}

function weaponStateIndex(h, guaranteed, fatePoint) {
    return ((h * 2 + guaranteed) * 2) + fatePoint;
}

function chronicledStateIndex(h, guaranteed) {
    return h * 2 + guaranteed;
}

function createTransitionLists(stateCount) {
    return Array.from({ length: stateCount }, () => []);
}

function addTransition(lists, from, to, probability) {
    if (probability > 0) lists[from].push([to, probability]);
}

function finalizeTransitionTable(lists) {
    const stateCount = lists.length;
    const offsets = new Uint32Array(stateCount + 1);
    let edgeCount = 0;

    for (let state = 0; state < stateCount; state += 1) {
        offsets[state] = edgeCount;
        edgeCount += lists[state].length;
    }
    offsets[stateCount] = edgeCount;

    const destinations = new Uint16Array(edgeCount);
    const probabilities = new Float64Array(edgeCount);
    let edge = 0;

    for (const stateTransitions of lists) {
        for (const [destination, probability] of stateTransitions) {
            destinations[edge] = destination;
            probabilities[edge] = probability;
            edge += 1;
        }
    }

    return { offsets, destinations, probabilities };
}

function createCharacterModel(config) {
    const stateCount = 90 * 2 * 4;
    const sameCount = createTransitionLists(stateCount);
    const targetCount = createTransitionLists(stateCount);

    for (let h = 0; h <= 89; h += 1) {
        const q5 = characterFiveStarRate(h);
        for (let guaranteed = 0; guaranteed <= 1; guaranteed += 1) {
            for (let counter = 0; counter <= 3; counter += 1) {
                const from = characterStateIndex(h, guaranteed, counter);
                if (q5 < 1) {
                    addTransition(sameCount, from, characterStateIndex(h + 1, guaranteed, counter), 1 - q5);
                }

                if (guaranteed === 1) {
                    addTransition(targetCount, from, characterStateIndex(0, 0, counter), q5);
                } else {
                    const radiance = radianceRate(counter);
                    addTransition(targetCount, from, characterStateIndex(0, 0, 1), q5 * radiance);
                    addTransition(targetCount, from, characterStateIndex(0, 0, Math.max(counter - 1, 0)), q5 * (1 - radiance) * 0.5);
                    addTransition(sameCount, from, characterStateIndex(0, 1, Math.min(counter + 1, 3)), q5 * (1 - radiance) * 0.5);
                }
            }
        }
    }

    return {
        stateCount,
        initialState: characterStateIndex(config.h, Number(config.g), config.c),
        sameCount: finalizeTransitionTable(sameCount),
        targetCount: finalizeTransitionTable(targetCount)
    };
}

function createWeaponModel(config) {
    const stateCount = 77 * 2 * 2;
    const sameCount = createTransitionLists(stateCount);
    const targetCount = createTransitionLists(stateCount);

    for (let h = 0; h <= 76; h += 1) {
        const q5 = weaponFiveStarRate(h);
        for (let guaranteed = 0; guaranteed <= 1; guaranteed += 1) {
            for (let fatePoint = 0; fatePoint <= 1; fatePoint += 1) {
                const from = weaponStateIndex(h, guaranteed, fatePoint);
                if (q5 < 1) {
                    addTransition(sameCount, from, weaponStateIndex(h + 1, guaranteed, fatePoint), 1 - q5);
                }

                if (fatePoint === 1) {
                    addTransition(targetCount, from, weaponStateIndex(0, 0, 0), q5);
                } else if (guaranteed === 1) {
                    addTransition(targetCount, from, weaponStateIndex(0, 0, 0), q5 * 0.5);
                    addTransition(sameCount, from, weaponStateIndex(0, 0, 1), q5 * 0.5);
                } else {
                    addTransition(targetCount, from, weaponStateIndex(0, 0, 0), q5 * 0.375);
                    addTransition(sameCount, from, weaponStateIndex(0, 0, 1), q5 * 0.375);
                    addTransition(sameCount, from, weaponStateIndex(0, 1, 1), q5 * 0.25);
                }
            }
        }
    }

    return {
        stateCount,
        initialState: weaponStateIndex(config.h, Number(config.g), config.e),
        sameCount: finalizeTransitionTable(sameCount),
        targetCount: finalizeTransitionTable(targetCount)
    };
}

function createChronicledModel(config) {
    const stateCount = 90 * 2;
    const sameCount = createTransitionLists(stateCount);
    const targetCount = createTransitionLists(stateCount);

    for (let h = 0; h <= 89; h += 1) {
        const q5 = characterFiveStarRate(h);
        for (let guaranteed = 0; guaranteed <= 1; guaranteed += 1) {
            const from = chronicledStateIndex(h, guaranteed);
            if (q5 < 1) {
                addTransition(sameCount, from, chronicledStateIndex(h + 1, guaranteed), 1 - q5);
            }

            if (guaranteed === 1) {
                addTransition(targetCount, from, chronicledStateIndex(0, 0), q5);
            } else {
                addTransition(targetCount, from, chronicledStateIndex(0, 0), q5 * 0.5);
                addTransition(sameCount, from, chronicledStateIndex(0, 1), q5 * 0.5);
            }
        }
    }

    return {
        stateCount,
        initialState: chronicledStateIndex(config.h, Number(config.g)),
        sameCount: finalizeTransitionTable(sameCount),
        targetCount: finalizeTransitionTable(targetCount)
    };
}

function createTransitionModel(config) {
    if (config.type === "character") return createCharacterModel(config);
    if (config.type === "weapon") return createWeaponModel(config);
    return createChronicledModel(config);
}

function propagateLayer(currentLayer, previousLayer, pulls, model) {
    const { stateCount, sameCount, targetCount } = model;

    for (let pull = 0; pull < pulls; pull += 1) {
        const currentOffset = pull * stateCount;
        const nextOffset = currentOffset + stateCount;

        for (let state = 0; state < stateCount; state += 1) {
            const sameProbability = currentLayer[currentOffset + state];
            if (sameProbability !== 0) {
                for (let edge = sameCount.offsets[state]; edge < sameCount.offsets[state + 1]; edge += 1) {
                    currentLayer[nextOffset + sameCount.destinations[edge]] += sameProbability * sameCount.probabilities[edge];
                }
            }

            if (previousLayer !== null) {
                const targetProbability = previousLayer[currentOffset + state];
                if (targetProbability !== 0) {
                    for (let edge = targetCount.offsets[state]; edge < targetCount.offsets[state + 1]; edge += 1) {
                        currentLayer[nextOffset + targetCount.destinations[edge]] += targetProbability * targetCount.probabilities[edge];
                    }
                }
            }
        }
    }
}

function sumFinalLayer(layer, pulls, stateCount) {
    const offset = pulls * stateCount;
    let sum = 0;
    for (let state = 0; state < stateCount; state += 1) {
        sum += layer[offset + state];
    }
    return sum;
}

function sumLayerAtPull(layer, pull, stateCount) {
    const offset = pull * stateCount;
    let sum = 0;
    for (let state = 0; state < stateCount; state += 1) {
        sum += layer[offset + state];
    }
    return sum;
}

function targetProbabilityByState(model) {
    const result = new Float64Array(model.stateCount);
    const transitions = model.targetCount;
    for (let state = 0; state < model.stateCount; state += 1) {
        let probability = 0;
        for (let edge = transitions.offsets[state]; edge < transitions.offsets[state + 1]; edge += 1) {
            probability += transitions.probabilities[edge];
        }
        result[state] = probability;
    }
    return result;
}

function analyzeSingleWishSeries(maximumPulls, targetCount, config) {
    const model = createTransitionModel(config);
    const layerSize = (maximumPulls + 1) * model.stateCount;
    const countProbabilities = [];
    let previousLayer = null;
    let currentLayer = new Float64Array(layerSize);
    let finalTargetLayer = null;

    for (let k = 0; k < targetCount; k += 1) {
        if (k === 0) currentLayer[model.initialState] = 1;
        propagateLayer(currentLayer, previousLayer, maximumPulls, model);

        const timeSeries = new Float64Array(maximumPulls + 1);
        for (let pull = 0; pull <= maximumPulls; pull += 1) {
            timeSeries[pull] = sumLayerAtPull(currentLayer, pull, model.stateCount);
        }
        countProbabilities.push(timeSeries);

        if (k === targetCount - 1) {
            finalTargetLayer = currentLayer;
            break;
        }

        if (previousLayer === null) {
            previousLayer = currentLayer;
            currentLayer = new Float64Array(layerSize);
        } else {
            const reusableLayer = previousLayer;
            reusableLayer.fill(0);
            previousLayer = currentLayer;
            currentLayer = reusableLayer;
        }
    }

    const arrival = new Float64Array(maximumPulls + 1);
    const targetProbability = targetProbabilityByState(model);
    for (let pull = 1; pull <= maximumPulls; pull += 1) {
        const offset = (pull - 1) * model.stateCount;
        let probability = 0;
        for (let state = 0; state < model.stateCount; state += 1) {
            probability += finalTargetLayer[offset + state] * targetProbability[state];
        }
        arrival[pull] = probability;
    }

    return { countProbabilities, arrival };
}

function calculateMixedDistribution(pulls, firstTarget, secondTarget, firstConfig, secondConfig) {
    const first = analyzeSingleWishSeries(pulls, firstTarget, firstConfig);
    const second = analyzeSingleWishSeries(pulls, secondTarget, secondConfig);
    const probabilities = [];
    const labels = [];
    const fullLabels = [];
    const firstShortName = shortTargetName(firstConfig.type);
    const secondShortName = shortTargetName(secondConfig.type);

    for (let count = 0; count < firstTarget; count += 1) {
        probabilities.push(first.countProbabilities[count][pulls]);
        labels.push([`${firstShortName} ${count}回`, `${secondShortName} 0回`]);
        fullLabels.push(`${targetName(firstConfig.type)}を${count}回、${targetName(secondConfig.type)}を0回獲得`);
    }

    for (let count = 0; count < secondTarget; count += 1) {
        let probability = 0;
        for (let switchPull = 1; switchPull <= pulls; switchPull += 1) {
            probability += first.arrival[switchPull] * second.countProbabilities[count][pulls - switchPull];
        }
        probabilities.push(probability);
        labels.push([`${firstShortName} ${firstTarget}回`, `${secondShortName} ${count}回`]);
        fullLabels.push(`${targetName(firstConfig.type)}を${firstTarget}回、${targetName(secondConfig.type)}を${count}回獲得`);
    }

    const knownProbability = probabilities.reduce((sum, probability) => sum + probability, 0);
    probabilities.push(Math.max(0, Math.min(1, 1 - knownProbability)));
    labels.push([`${firstShortName} ${firstTarget}回`, `${secondShortName} ${secondTarget}回以上`]);
    fullLabels.push(`${targetName(firstConfig.type)}を${firstTarget}回、${targetName(secondConfig.type)}を${secondTarget}回以上獲得`);

    return collapseMixedDistributionTail(
        { probabilities, labels, fullLabels },
        firstTarget,
        firstConfig,
        secondConfig
    );
}

function collapseMixedDistributionTail(result, firstTarget, firstConfig, secondConfig) {
    const { probabilities, labels, fullLabels } = result;
    if (probabilities.length <= 1) return { ...result, tailStart: null };

    const mode = probabilities.reduce(
        (best, probability, index) => probability > best.probability ? { index, probability } : best,
        { index: 0, probability: probabilities[0] || 0 }
    ).index;

    let maximumRemainingProbability = 0;
    let tailStart = probabilities.length;
    for (let index = probabilities.length - 1; index > mode; index -= 1) {
        maximumRemainingProbability = Math.max(maximumRemainingProbability, probabilities[index]);
        if (maximumRemainingProbability < DISTRIBUTION_TAIL_THRESHOLD) {
            tailStart = index;
        } else {
            break;
        }
    }

    // 最終区分はもともと「2種類目を目標数以上」の上側確率なので、
    // その区分だけが閾値未満の場合は表示を変更する必要がない。
    if (tailStart >= probabilities.length - 1) return { ...result, tailStart: null };

    const collapsedProbabilities = probabilities.slice(0, tailStart);
    const displayedExactProbability = collapsedProbabilities.reduce((sum, probability) => sum + probability, 0);
    const tailProbability = 1 - displayedExactProbability;
    collapsedProbabilities.push(Math.max(0, Math.min(1, tailProbability)));

    const collapsedLabels = labels.slice(0, tailStart);
    const collapsedFullLabels = fullLabels.slice(0, tailStart);
    const firstShortName = shortTargetName(firstConfig.type);
    const secondShortName = shortTargetName(secondConfig.type);

    if (tailStart < firstTarget) {
        collapsedLabels.push([`${firstShortName} ${tailStart}回以上`, ""]);
        collapsedFullLabels.push(`${targetName(firstConfig.type)}を${tailStart}回以上獲得した状態`);
    } else {
        const secondCount = tailStart - firstTarget;
        collapsedLabels.push([`${firstShortName} ${firstTarget}回`, `${secondShortName} ${secondCount}回以上`]);
        collapsedFullLabels.push(`${targetName(firstConfig.type)}を${firstTarget}回、${targetName(secondConfig.type)}を${secondCount}回以上獲得`);
    }

    return {
        probabilities: collapsedProbabilities,
        labels: collapsedLabels,
        fullLabels: collapsedFullLabels,
        tailStart
    };
}

function convolveArrivalDistributions(firstArrival, secondArrival) {
    const maximumPulls = (firstArrival.length - 1) + (secondArrival.length - 1);
    const completion = new Float64Array(maximumPulls + 1);

    for (let firstPull = 1; firstPull < firstArrival.length; firstPull += 1) {
        const firstProbability = firstArrival[firstPull];
        if (firstProbability === 0) continue;
        for (let secondPull = 1; secondPull < secondArrival.length; secondPull += 1) {
            const secondProbability = secondArrival[secondPull];
            if (secondProbability !== 0) {
                completion[firstPull + secondPull] += firstProbability * secondProbability;
            }
        }
    }

    return Array.from(completion);
}

function findTailStart(distribution, tailProbability) {
    if (tailProbability >= DISTRIBUTION_TAIL_THRESHOLD) return null;

    const mode = distribution.reduce(
        (best, probability, index) => probability > best.probability ? { index, probability } : best,
        { index: 0, probability: distribution[0] || 0 }
    ).index;

    let maximumRemainingProbability = tailProbability;
    let tailStart = distribution.length;
    for (let index = distribution.length - 1; index > mode; index -= 1) {
        maximumRemainingProbability = Math.max(maximumRemainingProbability, distribution[index]);
        if (maximumRemainingProbability < DISTRIBUTION_TAIL_THRESHOLD) {
            tailStart = index;
        } else {
            break;
        }
    }

    return tailStart;
}

function calculateDisplayDistribution(pulls, config) {
    if (pulls === 0) {
        return { probabilities: [1], tailStart: null };
    }

    const model = createTransitionModel(config);
    const layerSize = (pulls + 1) * model.stateCount;
    let previousLayer = null;
    let currentLayer = new Float64Array(layerSize);
    const distribution = [];
    let cumulativeProbability = 0;

    for (let k = 0; k <= pulls; k += 1) {
        if (k === 0) currentLayer[model.initialState] = 1;
        propagateLayer(currentLayer, previousLayer, pulls, model);

        const probability = sumFinalLayer(currentLayer, pulls, model.stateCount);
        distribution.push(probability);
        cumulativeProbability += probability;
        const tailProbability = Math.max(0, Math.min(1, 1 - cumulativeProbability));

        if (tailProbability < DISTRIBUTION_TAIL_THRESHOLD || k === pulls) {
            if (tailProbability <= Number.EPSILON * 8 || k === pulls) {
                return { probabilities: distribution, tailStart: null };
            }

            const tailStart = findTailStart(distribution, tailProbability);
            const probabilities = distribution.slice(0, tailStart);
            const displayedExactProbability = probabilities.reduce((sum, value) => sum + value, 0);
            probabilities.push(Math.max(0, Math.min(1, 1 - displayedExactProbability)));
            return { probabilities, tailStart };
        }

        if (previousLayer === null) {
            previousLayer = currentLayer;
            currentLayer = new Float64Array(layerSize);
        } else {
            const reusableLayer = previousLayer;
            reusableLayer.fill(0);
            previousLayer = currentLayer;
            currentLayer = reusableLayer;
        }
    }

    return { probabilities: distribution, tailStart: null };
}

function calculateArrivalDistribution(targetCount, config) {
    const model = createTransitionModel(config);
    const { stateCount, sameCount, targetCount: targetTransitions } = model;
    const dpSize = targetCount * stateCount;
    let current = new Float64Array(dpSize);
    let next = new Float64Array(dpSize);
    current[model.initialState] = 1;
    const arrival = [0];
    const safetyLimit = 180 * targetCount;

    for (let pull = 1; pull <= safetyLimit; pull += 1) {
        let probabilityAtPull = 0;
        let hasUnfinishedState = false;
        next.fill(0);

        for (let k = 0; k < targetCount; k += 1) {
            const countOffset = k * stateCount;
            for (let state = 0; state < stateCount; state += 1) {
                const stateProbability = current[countOffset + state];
                if (stateProbability === 0) continue;

                for (let edge = sameCount.offsets[state]; edge < sameCount.offsets[state + 1]; edge += 1) {
                    const destination = countOffset + sameCount.destinations[edge];
                    next[destination] += stateProbability * sameCount.probabilities[edge];
                    hasUnfinishedState = true;
                }

                for (let edge = targetTransitions.offsets[state]; edge < targetTransitions.offsets[state + 1]; edge += 1) {
                    const transitionedProbability = stateProbability * targetTransitions.probabilities[edge];
                    if (k + 1 === targetCount) {
                        probabilityAtPull += transitionedProbability;
                    } else {
                        const destination = countOffset + stateCount + targetTransitions.destinations[edge];
                        next[destination] += transitionedProbability;
                        hasUnfinishedState = true;
                    }
                }
            }
        }

        arrival.push(probabilityAtPull);

        if (!hasUnfinishedState) {
            return arrival;
        }

        const swap = current;
        current = next;
        next = swap;
    }

    throw new Error("最大保証回数を確定できませんでした。入力状態を確認してください。");
}

function normalizeIntegerInput(input, min, max) {
    const rawValue = Number(input.value);
    const finiteValue = Number.isNaN(rawValue)
        ? min
        : rawValue === Infinity
            ? max
            : rawValue === -Infinity
                ? min
                : rawValue;
    const value = Math.min(max, Math.max(min, Math.floor(finiteValue)));
    input.value = String(value);
    input.setCustomValidity("");
    return value;
}

function normalizeRealInput(input, min, max, canonicalize = true) {
    const rawValue = Number(input.value);
    const value = Number.isNaN(rawValue)
        ? min
        : Math.min(max, Math.max(min, rawValue));
    if (canonicalize || !Number.isFinite(rawValue) || rawValue < min || rawValue > max) {
        input.value = String(value);
    }
    input.setCustomValidity("");
    return value;
}

function readInteger(input, min, max) {
    return normalizeIntegerInput(input, min, max);
}

function calculateResourcePulls(inputs) {
    const fate = readInteger(inputs.fate, 0, Number.MAX_SAFE_INTEGER, "紡がれた運命");
    const primogem = readInteger(inputs.primogem, 0, Number.MAX_SAFE_INTEGER, "原石");
    const crystal = readInteger(inputs.crystal, 0, Number.MAX_SAFE_INTEGER, "創世結晶");
    const starlight = readInteger(inputs.starlight, 0, Number.MAX_SAFE_INTEGER, "スターライト");
    const expectedStarlight = normalizeRealInput(inputs.expectedStarlight, 0, 10, false);

    const currentlyAvailablePulls = fate
        + Math.floor((primogem + crystal) / 160)
        + Math.floor(starlight / 5);
    return Math.floor(currentlyAvailablePulls / (1 - expectedStarlight / 50));
}

function setupResourceDetails({ toggle, panel, pullInput, pullLabel, inputs, clearResult }) {
    const updatePullCount = () => {
        try {
            pullInput.value = String(calculateResourcePulls(inputs));
            pullInput.setCustomValidity("");
        } catch (error) {
            pullInput.value = "";
            pullInput.setCustomValidity(error instanceof Error ? error.message : String(error));
        }
        clearResult();
    };

    toggle.addEventListener("click", () => {
        const willOpen = panel.hidden;
        panel.hidden = !willOpen;
        toggle.setAttribute("aria-expanded", String(willOpen));
        toggle.textContent = willOpen ? "手入力に戻す" : "所持アイテムから計算";
        pullInput.readOnly = willOpen;
        pullLabel.innerHTML = `${willOpen ? "合計祈願回数" : pullLabel.dataset.manualLabel} <span class="symbol">n</span>`;
        if (willOpen) {
            updatePullCount();
        } else {
            pullInput.setCustomValidity("");
        }
    });

    for (const input of Object.values(inputs)) input.addEventListener("input", updatePullCount);
    inputs.expectedStarlight.addEventListener("blur", () => {
        normalizeRealInput(inputs.expectedStarlight, 0, 10);
        updatePullCount();
    });
}

function bindIntegerNormalization(input, minValue, maxValue) {
    input.addEventListener("change", () => {
        const min = typeof minValue === "function" ? minValue() : minValue;
        const max = typeof maxValue === "function" ? maxValue() : maxValue;
        normalizeIntegerInput(input, min, max);
    });
}

function readConfig() {
    const type = elements.wishType.value;
    const maxH = type === "weapon" ? 76 : 89;
    return {
        type,
        h: readInteger(elements.pityCount, 0, maxH, "最後に★5が排出されてからの祈願回数"),
        g: elements.guaranteed.value === "true",
        c: Number(elements.radianceCount.value),
        e: Number(elements.fatePoint.value)
    };
}

function targetName(type) {
    if (type === "character") return "ピックアップ★5キャラクター";
    if (type === "weapon") return "軌定★5武器";
    return "集録軌定の指定対象";
}

function shortTargetName(type) {
    if (type === "character") return "キャラ";
    if (type === "weapon") return "武器";
    return "集録";
}

function maximumTargetCopies(type) {
    return type === "weapon" ? MAX_WEAPON_COPIES : MAX_CHARACTER_COPIES;
}

function formatPercent(probability) {
    const percent = probability * 100;
    if (percent === 0) return "0%";
    if (percent < 0.0001) return `${percent.toExponential(3)}%`;
    if (percent < 0.1) return `${percent.toFixed(4)}%`;
    return `${percent.toFixed(2)}%`;
}

function formatProbability(probability) {
    if (probability === 0) return "0";
    if (probability < 0.000001) return probability.toExponential(4);
    return probability.toFixed(7).replace(/0+$/, "").replace(/\.$/, "");
}

function commonChartOptions(yTitle) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: false, layout: { padding: { top: 17 } },
        interaction: { mode: "nearest", intersect: false },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: "rgba(45, 48, 55, 0.94)",
                padding: 11,
                titleFont: { weight: "600" },
                displayColors: false
            }
        },
        scales: {
            x: {
                title: { display: true, text: "祈願回数 / 獲得数", color: "#616771" },
                grid: { display: false },
                ticks: { color: "#6d727c", maxRotation: 0, autoSkip: true, maxTicksLimit: 14 }
            },
            y: {
                beginAtZero: true,
                title: { display: true, text: yTitle, color: "#616771" },
                grid: { color: "rgba(109, 114, 124, 0.13)" },
                ticks: { color: "#6d727c" }
            }
        }
    };
}

function cumulativeFromRight(probabilities) {
    const result = Array(probabilities.length).fill(0);
    let sum = 0;
    for (let index = probabilities.length - 1; index >= 0; index -= 1) {
        sum += probabilities[index];
        result[index] = Math.max(0, Math.min(1, sum));
    }
    return result;
}

function cumulativeFromLeft(probabilities) {
    const result = Array(probabilities.length).fill(0);
    let sum = 0;
    for (let index = 0; index < probabilities.length; index += 1) {
        sum += probabilities[index];
        result[index] = Math.max(0, Math.min(1, sum));
    }
    return result;
}

function firstVisibleCategory(probabilities) {
    const firstPositive = probabilities.findIndex(probability => probability > 0);
    return Math.max((firstPositive === -1 ? 0 : firstPositive) - 1, 0);
}

function upperVisibleCategory(probabilities) {
    if (probabilities[0] > 0) return 0;
    return Math.min(firstVisibleCategory(probabilities) + 1, probabilities.length - 1);
}

function niceTickStep(maximum, targetTickCount = 14, minimumStep = 0) {
    if (!(maximum > 0)) return Math.max(1, minimumStep);
    const rawStep = maximum / targetTickCount;
    const magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const normalizedStep = rawStep / magnitude;
    const factor = [1, 2, 2.5, 5, 10].find(candidate => candidate >= normalizedStep) || 10;
    return Math.max(minimumStep, factor * magnitude);
}

function nicePrimogemTickStep(maximum, targetTickCount = 14) {
    const candidates = [];
    const factors = [1, 2, 2.5, 5];
    for (let exponent = 2; exponent <= 7; exponent += 1) {
        const magnitude = 10 ** exponent;
        for (const factor of factors) candidates.push(factor * magnitude);
    }

    const minimumStep = maximum / targetTickCount;
    return candidates.find(candidate => candidate >= minimumStep) || candidates[candidates.length - 1];
}

function primogemAxisUnit(maximumPrimogems) {
    if (maximumPrimogems >= 15000) return { divisor: 10000, label: "万個" };
    if (maximumPrimogems >= 1500) return { divisor: 1000, label: "千個" };
    return { divisor: 100, label: "百個" };
}

function configureTimingXAxis(options, maximumPulls, axis) {
    const rawMaximum = axis === "primogems" ? maximumPulls * 160 : maximumPulls;
    const targetTickCount = window.matchMedia("(max-width: 767px)").matches ? 8 : 14;
    const rawStepSize = axis === "primogems"
        ? nicePrimogemTickStep(rawMaximum, targetTickCount)
        : niceTickStep(rawMaximum, targetTickCount, 1);
    const unit = axis === "primogems" ? primogemAxisUnit(rawMaximum) : { divisor: 1, label: "" };
    const maximum = rawMaximum / unit.divisor;
    const stepSize = rawStepSize / unit.divisor;
    const tickValues = [];
    for (let rawValue = 0; rawValue <= rawMaximum + rawStepSize * 1e-8; rawValue += rawStepSize) {
        tickValues.push(Math.round(rawValue) / unit.divisor);
    }
    options.scales.x.type = "linear";
    options.scales.x.min = 0;
    options.scales.x.max = maximum;
    options.scales.x.afterBuildTicks = scale => {
        scale.ticks = tickValues.map(value => ({ value }));
    };
    options.scales.x.ticks.autoSkip = false;
    options.scales.x.ticks.maxTicksLimit = tickValues.length;
    options.scales.x.ticks.stepSize = stepSize;
    options.scales.x.ticks.precision = axis === "primogems" ? 1 : 0;
    options.scales.x.ticks.callback = value => Number(value).toLocaleString("ja-JP", { maximumFractionDigits: 1 });
    options.scales.x.grid = {
        display: true,
        drawTicks: true,
        color: context => context.index % 2 === 0 ? "rgba(109, 114, 124, 0.16)" : "transparent",
        lineWidth: context => context.index % 2 === 0 ? 1 : 0
    };
    return unit;
}

function setPercentAxisNearMaximum(options, values) {
    let maximum = 0;
    for (const value of values) maximum = Math.max(maximum, value);
    options.scales.y.suggestedMax = Math.min(100, maximum > 0 ? maximum * 1.1 : 1);
    options.scales.y.ticks.callback = value => `${value}%`;
}

function renderDistributionChart(result, pulls, config) {
    const view = viewModes.singleDistribution;
    const distributionStartIndex = firstVisibleCategory(result.probabilities);
    const startIndex = view === "upper" ? upperVisibleCategory(result.probabilities) : distributionStartIndex;
    const plottedProbabilities = view === "upper" ? cumulativeFromRight(result.probabilities) : result.probabilities;
    const displayedProbabilities = plottedProbabilities.slice(startIndex);
    const labels = displayedProbabilities.map((_, offset) => {
        const k = startIndex + offset;
        if (result.tailStart !== null && k === result.probabilities.length - 1) return `${result.tailStart}回以上`;
        return view === "upper" ? `${k}回以上` : `${k}回`;
    });
    const values = displayedProbabilities.map(value => value * 100);
    const options = commonChartOptions(view === "upper" ? "上側確率（%）" : "確率（%）");
    options.scales.x.title.text = "ピックアップ★5の獲得数 m";
    setPercentAxisNearMaximum(options, values);
    options.plugins.tooltip.callbacks = {
        title: items => `${targetName(config.type)}を${items[0].label}獲得`,
        label: item => formatPercent(item.raw / 100)
    };
    setChartTextSize(options, chartUsesCompactText("single-distribution"));
    if (distributionChart) distributionChart.destroy();
    elements.distributionChartCard.hidden = false;
    distributionChart = new Chart(document.getElementById("distribution-chart"), {
        type: "bar",
        data: { labels, datasets: [{ data: values, backgroundColor: values.map(v => v === Math.max(...values) ? "#119487" : "#85d4c4"), borderWidth: 0, borderRadius: 6, maxBarThickness: 62 }] },
        options
    });

    elements.distributionChartTitle.textContent = view === "upper" ? `${pulls}回祈願したときにピックアップ★5を一定回数以上獲得する確率` : `${pulls}回祈願したときのピックアップ★5の獲得数分布`;
    const mostLikely = result.probabilities.reduce((best, value, index) => value > best.value ? { index, value } : best, { index: 0, value: result.probabilities[0] || 0 });
    const mostLikelyLabel = result.tailStart !== null && mostLikely.index === result.probabilities.length - 1 ? `${result.tailStart}回以上` : `${mostLikely.index}回`;
    elements.distributionMessage.textContent = `ピックアップ★5の獲得数の最頻値は${mostLikelyLabel}です。`;
    elements.distributionMessage.classList.remove("error");
}

function renderTimingChart(arrival, targetCount, config) {
    const view = viewModes.singleTiming;
    const axis = axisModes.singleTiming;
    const rawProbabilities = view === "cumulative" ? cumulativeFromLeft(arrival) : arrival;
    const probabilities = rawProbabilities.map(probability => probability * 100);
    const maximumPulls = arrival.length - 1;
    const options = commonChartOptions(view === "cumulative" ? "累積確率（%）" : "確率（%）");
    const axisUnit = configureTimingXAxis(options, maximumPulls, axis);
    const dataPoints = probabilities.map((probability, n) => ({ x: axis === "primogems" ? n * 160 / axisUnit.divisor : n, y: probability }));
    options.scales.x.title.text = axis === "primogems" ? `原石換算量（${axisUnit.label}）` : "祈願回数 n";
    if (view === "cumulative") {
        options.scales.y.max = 100;
        options.scales.y.ticks.callback = value => `${value}%`;
    } else {
        setPercentAxisNearMaximum(options, probabilities);
    }
    options.plugins.tooltip.callbacks = {
        title: items => axis === "primogems"
            ? (() => {
                const primogems = Math.round(items[0].parsed.x * axisUnit.divisor);
                return `原石換算量：${primogems.toLocaleString("ja-JP")}個（${primogems / 160}回分）`;
            })()
            : `祈願回数：${items[0].parsed.x}回`,
        label: item => `${view === "cumulative" ? "累積確率" : "確率"} ${formatPercent(item.parsed.y / 100)}`
    };
    options.parsing = false;
    options.plugins.decimation = { enabled: true, algorithm: "min-max" };
    setChartTextSize(options, chartUsesCompactText("single-timing"));

    if (timingChart) timingChart.destroy();
    elements.timingChartCard.hidden = false;
    timingChart = new Chart(document.getElementById("timing-chart"), {
        type: "line",
        data: { datasets: [{ data: dataPoints, borderColor: "#09887f", backgroundColor: "rgba(24, 176, 158, 0.13)", borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, pointHitRadius: 8, fill: true, tension: 0.08 }] },
        options
    });

    if (view === "cumulative") {
        const medianPull = rawProbabilities.findIndex(probability => probability >= 0.5);
        elements.timingChartTitle.textContent = `${targetName(config.type)}を${targetCount}回以上獲得する累積確率`;
        if (axis === "primogems") {
            const primogems = medianPull * 160;
            elements.timingMessage.textContent = `目標達成に必要な原石換算量の中央値は${primogems.toLocaleString("ja-JP")}個です。`;
        } else {
            elements.timingMessage.textContent = `目標達成に必要な祈願回数の中央値は${medianPull}回です。`;
        }
    } else {
        const peak = arrival.reduce((best, value, index) => value > best.value ? { index, value } : best, { index: 0, value: 0 });
        elements.timingChartTitle.textContent = `${targetName(config.type)}の${targetCount}回目の獲得が起こる祈願回数`;
        if (axis === "primogems") {
            const primogems = peak.index * 160;
            elements.timingMessage.textContent = `目標達成に必要な原石換算量の最頻値は${primogems.toLocaleString("ja-JP")}個です。`;
        } else {
            elements.timingMessage.textContent = `目標達成に必要な祈願回数の最頻値は${peak.index}回です。`;
        }
    }
    elements.timingMessage.classList.remove("error");
}

function mixedUpperLabels(result, firstTarget, secondTarget, firstConfig, secondConfig) {
    const labels = [];
    const fullLabels = [];
    const firstShortName = shortTargetName(firstConfig.type);
    const secondShortName = shortTargetName(secondConfig.type);
    for (let index = 0; index < result.probabilities.length; index += 1) {
        if (index < firstTarget) {
            labels.push([`${firstShortName} ${index}回以上`, ""]);
            fullLabels.push(`${targetName(firstConfig.type)}を${index}回以上獲得した状態`);
        } else {
            const secondCount = index - firstTarget;
            labels.push([`${firstShortName} ${firstTarget}回`, `${secondShortName} ${secondCount}回以上`]);
            fullLabels.push(`${targetName(firstConfig.type)}を${firstTarget}回、${targetName(secondConfig.type)}を${secondCount}回以上獲得`);
        }
    }
    return { labels, fullLabels };
}

function renderMixedDistributionChart(result, pulls, firstTarget, secondTarget, firstConfig, secondConfig) {
    const view = viewModes.mixedDistribution;
    const distributionStartIndex = firstVisibleCategory(result.probabilities);
    const startIndex = view === "upper" ? upperVisibleCategory(result.probabilities) : distributionStartIndex;
    const upperLabels = mixedUpperLabels(result, firstTarget, secondTarget, firstConfig, secondConfig);
    const plottedProbabilities = view === "upper" ? cumulativeFromRight(result.probabilities) : result.probabilities;
    const displayedProbabilities = plottedProbabilities.slice(startIndex);
    const labels = (view === "upper" ? upperLabels.labels : result.labels).slice(startIndex);
    const fullLabels = (view === "upper" ? upperLabels.fullLabels : result.fullLabels).slice(startIndex);
    const values = displayedProbabilities.map(probability => probability * 100);
    const options = commonChartOptions(view === "upper" ? "上側確率（%）" : "確率（%）");
    options.scales.x.title.text = "ピックアップ★5の獲得状況";
    setMixedDistributionTickDensity(options, values.length, chartUsesCompactText("mixed-distribution"));
    setPercentAxisNearMaximum(options, values);
    options.plugins.tooltip.callbacks = { title: items => fullLabels[items[0].dataIndex], label: item => formatPercent(item.raw / 100) };
    setChartTextSize(options, chartUsesCompactText("mixed-distribution"));
    if (mixedDistributionChart) mixedDistributionChart.destroy();
    elements.mixedDistributionChartCard.hidden = false;
    mixedDistributionChart = new Chart(document.getElementById("mixed-distribution-chart"), {
        type: "bar",
        data: { labels, datasets: [{ data: values, backgroundColor: values.map(v => v === Math.max(...values) ? "#119487" : "#85d4c4"), borderWidth: 0, borderRadius: 6, maxBarThickness: 62 }] },
        options
    });

    elements.mixedDistributionChartTitle.textContent = view === "upper" ? `${pulls}回祈願したときのピックアップ★5の獲得状況分布（上側確率）` : `${pulls}回祈願したときのピックアップ★5の獲得状況分布`;
    const mostLikely = result.probabilities.reduce((best, probability, index) => probability > best.probability ? { index, probability } : best, { index: 0, probability: result.probabilities[0] || 0 });
    elements.mixedDistributionMessage.textContent = `ピックアップ★5の獲得状況の最頻値は「${result.fullLabels[mostLikely.index]}」です。`;
    elements.mixedDistributionMessage.classList.remove("error");
}

function renderMixedTimingChart(completion, firstTarget, secondTarget, firstConfig, secondConfig) {
    const view = viewModes.mixedTiming;
    const axis = axisModes.mixedTiming;
    const rawProbabilities = view === "cumulative" ? cumulativeFromLeft(completion) : completion;
    const probabilities = rawProbabilities.map(probability => probability * 100);
    const maximumPulls = completion.length - 1;
    const options = commonChartOptions(view === "cumulative" ? "累積確率（%）" : "確率（%）");
    const axisUnit = configureTimingXAxis(options, maximumPulls, axis);
    const dataPoints = probabilities.map((probability, pull) => ({ x: axis === "primogems" ? pull * 160 / axisUnit.divisor : pull, y: probability }));
    options.scales.x.title.text = axis === "primogems" ? `合計原石換算量（${axisUnit.label}）` : "合計祈願回数 n";
    if (view === "cumulative") {
        options.scales.y.max = 100;
        options.scales.y.ticks.callback = value => `${value}%`;
    } else {
        setPercentAxisNearMaximum(options, probabilities);
    }
    options.plugins.tooltip.callbacks = {
        title: items => axis === "primogems"
            ? (() => {
                const primogems = Math.round(items[0].parsed.x * axisUnit.divisor);
                return `合計原石換算量：${primogems.toLocaleString("ja-JP")}個（${primogems / 160}回分）`;
            })()
            : `合計祈願回数：${items[0].parsed.x}回`,
        label: item => `${view === "cumulative" ? "累積確率" : "確率"} ${formatPercent(item.parsed.y / 100)}`
    };
    options.parsing = false;
    options.plugins.decimation = { enabled: true, algorithm: "min-max" };
    setChartTextSize(options, chartUsesCompactText("mixed-timing"));

    if (mixedTimingChart) mixedTimingChart.destroy();
    elements.mixedTimingChartCard.hidden = false;
    mixedTimingChart = new Chart(document.getElementById("mixed-timing-chart"), {
        type: "line",
        data: { datasets: [{ data: dataPoints, borderColor: "#09887f", backgroundColor: "rgba(24, 176, 158, 0.13)", borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, pointHitRadius: 8, fill: true, tension: 0.08 }] },
        options
    });

    if (view === "cumulative") {
        const medianPull = rawProbabilities.findIndex(probability => probability >= 0.5);
        elements.mixedTimingChartTitle.textContent = `${targetName(firstConfig.type)}を${firstTarget}回、${targetName(secondConfig.type)}を${secondTarget}回以上獲得する累積確率`;
        if (axis === "primogems") {
            const primogems = medianPull * 160;
            elements.mixedTimingMessage.textContent = `目標達成に必要な原石換算量の中央値は${primogems.toLocaleString("ja-JP")}個です。`;
        } else {
            elements.mixedTimingMessage.textContent = `目標達成に必要な祈願回数の中央値は${medianPull}回です。`;
        }
    } else {
        const peak = completion.reduce((best, probability, index) => probability > best.probability ? { index, probability } : best, { index: 0, probability: 0 });
        elements.mixedTimingChartTitle.textContent = `${targetName(firstConfig.type)}を${firstTarget}回、${targetName(secondConfig.type)}を${secondTarget}回獲得するために必要な祈願回数`;
        if (axis === "primogems") {
            const primogems = peak.index * 160;
            elements.mixedTimingMessage.textContent = `目標達成に必要な原石換算量の最頻値は${primogems.toLocaleString("ja-JP")}個です。`;
        } else {
            elements.mixedTimingMessage.textContent = `目標達成に必要な祈願回数の最頻値は${peak.index}回です。`;
        }
    }
    elements.mixedTimingMessage.classList.remove("error");
}

function showError(element, error) {
    element.textContent = error instanceof Error ? error.message : String(error);
    element.classList.add("error");
}

function updateConditionalFields() {
    const type = elements.wishType.value;
    const isCharacter = type === "character";
    const isWeapon = type === "weapon";
    elements.radianceField.hidden = !isCharacter;
    elements.fateField.hidden = !isWeapon;

    const maxH = isWeapon ? 76 : 89;
    elements.pityCount.max = String(maxH);
    normalizeIntegerInput(elements.pityCount, 0, maxH);
    elements.pityHelp.textContent = `0〜${maxH}の整数`;
    const maxCopies = maximumTargetCopies(type);
    elements.targetCount.max = String(maxCopies);
    normalizeIntegerInput(elements.targetCount, 1, maxCopies);
    elements.targetCountHelp.textContent = `入力範囲：1〜${maxCopies}回`;

    if (isCharacter) {
        elements.guaranteedLabel.innerHTML = "次の★5がピックアップ確定か <span class=\"symbol\">g</span>";
    } else if (isWeapon) {
        elements.guaranteedLabel.innerHTML = "次の★5がいずれかのピックアップ武器で確定か <span class=\"symbol\">g</span>";
    } else {
        elements.guaranteedLabel.innerHTML = "次の★5が指定対象で確定か <span class=\"symbol\">g</span>";
    }
}

function updateMixedWishFields(position, type) {
    const isFirst = position === "first";
    const suffix = isFirst ? "₁" : "₂";
    const hInput = isFirst ? elements.mixedFirstH : elements.mixedSecondH;
    const hHelp = isFirst ? elements.mixedFirstHHelp : elements.mixedSecondHHelp;
    const gLabel = isFirst ? elements.mixedFirstGLabel : elements.mixedSecondGLabel;
    const special = isFirst ? elements.mixedFirstSpecial : elements.mixedSecondSpecial;
    const specialField = isFirst ? elements.mixedFirstSpecialField : elements.mixedSecondSpecialField;
    const specialLabel = isFirst ? elements.mixedFirstSpecialLabel : elements.mixedSecondSpecialLabel;
    const specialHelp = isFirst ? elements.mixedFirstSpecialHelp : elements.mixedSecondSpecialHelp;
    const radianceHelp = isFirst ? elements.mixedFirstRadianceHelp : elements.mixedSecondRadianceHelp;
    const targetInput = isFirst ? elements.mixedFirstTarget : elements.mixedSecondTarget;
    const targetHelp = isFirst ? elements.mixedFirstTargetHelp : elements.mixedSecondTargetHelp;
    const isCharacter = type === "character";
    const isWeapon = type === "weapon";
    const maxH = isWeapon ? 76 : 89;

    hInput.max = String(maxH);
    normalizeIntegerInput(hInput, 0, maxH);
    hHelp.textContent = `0〜${maxH}の整数`;
    const maxCopies = maximumTargetCopies(type);
    targetInput.max = String(maxCopies);
    normalizeIntegerInput(targetInput, 1, maxCopies);
    targetHelp.textContent = `入力範囲：1〜${maxCopies}回`;
    radianceHelp.hidden = !isCharacter;
    if (!isCharacter) radianceHelp.open = false;
    specialField.hidden = type === "chronicled";

    if (isCharacter) {
        gLabel.innerHTML = `次の★5がピックアップ確定か <span class="symbol">g${suffix}</span>`;
        specialLabel.innerHTML = `掴みし明光カウンター <span class="symbol">C${suffix}</span>`;
        special.innerHTML = "<option value=\"0\">0</option><option value=\"1\" selected>1</option><option value=\"2\">2</option><option value=\"3\">3</option>";
        if (specialHelp) {
            specialHelp.hidden = true;
            specialHelp.textContent = "";
        }
    } else if (isWeapon) {
        gLabel.innerHTML = `次の★5がいずれかのピックアップ武器で確定か <span class="symbol">g${suffix}</span>`;
        specialLabel.innerHTML = `神鋳軌定の命定値 <span class="symbol">E${suffix}</span>`;
        special.innerHTML = "<option value=\"0\" selected>0</option><option value=\"1\">1</option>";
        if (specialHelp) specialHelp.hidden = false;
    } else {
        gLabel.innerHTML = `次の★5が指定対象で確定か <span class="symbol">g${suffix}</span>`;
        special.innerHTML = "<option value=\"0\" selected>0</option>";
        if (specialHelp) {
            specialHelp.hidden = true;
            specialHelp.textContent = "";
        }
    }
}

function mixedTypes() {
    return {
        first: elements.mixedFirstType.value,
        second: elements.mixedSecondType.value
    };
}

let previousMixedTypes = mixedTypes();

function rememberMixedTypes() {
    previousMixedTypes = mixedTypes();
}

function updateMixedTypeFields() {
    const types = mixedTypes();
    for (const option of elements.mixedFirstType.options) option.disabled = false;
    for (const option of elements.mixedSecondType.options) option.disabled = false;
    updateMixedWishFields("first", types.first);
    updateMixedWishFields("second", types.second);
}

function handleMixedTypeChange(changedPosition) {
    const types = mixedTypes();
    if (types.first === types.second) {
        elements.mixedFirstType.value = previousMixedTypes.second;
        elements.mixedSecondType.value = previousMixedTypes.first;
        // Move values before applying the new limits (e.g. 89 vs 76).
        for (const [first, second] of [
            [elements.mixedFirstH, elements.mixedSecondH],
            [elements.mixedFirstG, elements.mixedSecondG],
            [elements.mixedFirstTarget, elements.mixedSecondTarget]
        ]) {
            [first.value, second.value] = [second.value, first.value];
        }
        const firstSpecial = elements.mixedFirstSpecial.value;
        const secondSpecial = elements.mixedSecondSpecial.value;
        updateMixedTypeFields();
        // The special options depend on the type and are rebuilt above.
        elements.mixedFirstSpecial.value = secondSpecial;
        elements.mixedSecondSpecial.value = firstSpecial;
    } else {
        updateMixedWishFields(changedPosition, types[changedPosition]);
    }
    previousMixedTypes = mixedTypes();
    clearMixedDistributionResult();
    clearMixedTimingResult();
}

function readMixedWishConfig(position, type) {
    const isFirst = position === "first";
    const hInput = isFirst ? elements.mixedFirstH : elements.mixedSecondH;
    const gInput = isFirst ? elements.mixedFirstG : elements.mixedSecondG;
    const specialInput = isFirst ? elements.mixedFirstSpecial : elements.mixedSecondSpecial;
    const maxH = type === "weapon" ? 76 : 89;
    const label = isFirst ? "1種類目" : "2種類目";
    const specialValue = Number(specialInput.value);

    return {
        type,
        h: readInteger(hInput, 0, maxH, `${label}で最後に★5が排出されてからの祈願回数`),
        g: gInput.value === "true",
        c: type === "character" ? specialValue : 1,
        e: type === "weapon" ? specialValue : 0
    };
}

function readMixedInputs() {
    const types = mixedTypes();
    if (types.first === types.second) throw new Error("1種類目と2種類目には異なる祈願種類を選んでください。");
    return {
        firstConfig: readMixedWishConfig("first", types.first),
        secondConfig: readMixedWishConfig("second", types.second),
        firstTarget: readInteger(elements.mixedFirstTarget, 1, maximumTargetCopies(types.first), "1種類目の目標獲得数"),
        secondTarget: readInteger(elements.mixedSecondTarget, 1, maximumTargetCopies(types.second), "2種類目の目標獲得数")
    };
}

function updateAnalysisMode() {
    const isMixed = elements.analysisMode.value === "mixed";
    for (const section of elements.singleSections) section.hidden = isMixed;
    for (const section of elements.compositeSections) section.hidden = !isMixed;

    requestAnimationFrame(() => {
        if (isMixed) {
            if (mixedDistributionChart) mixedDistributionChart.resize();
            if (mixedTimingChart) mixedTimingChart.resize();
        } else {
            if (distributionChart) distributionChart.resize();
            if (timingChart) timingChart.resize();
        }
    });
}

function clearDistributionResult() {
    distributionCache = null;
    if (distributionChart) distributionChart.destroy();
    distributionChart = null;
    elements.distributionChartCard.hidden = true;
    elements.distributionMessage.textContent = "祈願回数を入力して「計算する」を押してください。";
    elements.distributionMessage.classList.remove("error");
}

function clearTimingResult() {
    timingCache = null;
    if (timingChart) timingChart.destroy();
    timingChart = null;
    elements.timingChartCard.hidden = true;
    elements.timingMessage.textContent = "目標獲得数を入力して「計算する」を押してください。";
    elements.timingMessage.classList.remove("error");
}

function clearMixedDistributionResult() {
    mixedDistributionCache = null;
    if (mixedDistributionChart) mixedDistributionChart.destroy();
    mixedDistributionChart = null;
    elements.mixedDistributionChartCard.hidden = true;
    elements.mixedDistributionMessage.textContent = "合計祈願回数を入力して「計算する」を押してください。";
    elements.mixedDistributionMessage.classList.remove("error");
}

function clearMixedTimingResult() {
    mixedTimingCache = null;
    if (mixedTimingChart) mixedTimingChart.destroy();
    mixedTimingChart = null;
    elements.mixedTimingChartCard.hidden = true;
    elements.mixedTimingMessage.textContent = "目標獲得数を入力して「計算する」を押してください。";
    elements.mixedTimingMessage.classList.remove("error");
}

function rerenderSegmentGroup(group) {
    if (group === "single-distribution" && distributionCache) {
        renderDistributionChart(distributionCache.result, distributionCache.pulls, distributionCache.config);
    } else if (group === "single-timing" && timingCache) {
        renderTimingChart(timingCache.arrival, timingCache.targetCount, timingCache.config);
    } else if (group === "mixed-distribution" && mixedDistributionCache) {
        const cache = mixedDistributionCache;
        renderMixedDistributionChart(cache.result, cache.pulls, cache.firstTarget, cache.secondTarget, cache.firstConfig, cache.secondConfig);
    } else if (group === "mixed-timing" && mixedTimingCache) {
        const cache = mixedTimingCache;
        renderMixedTimingChart(cache.completion, cache.firstTarget, cache.secondTarget, cache.firstConfig, cache.secondConfig);
    }
}

for (const button of elements.segmentButtons) {
    button.addEventListener("click", () => {
        const groupElement = button.closest("[data-view-group]");
        const group = groupElement.dataset.viewGroup;
        for (const sibling of groupElement.querySelectorAll(".segment-button")) {
            const isActive = sibling === button;
            sibling.classList.toggle("is-active", isActive);
            sibling.setAttribute("aria-pressed", String(isActive));
        }

        const viewKey = group.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        viewModes[viewKey] = button.dataset.view;
        rerenderSegmentGroup(group);
    });
}

for (const button of elements.axisButtons) {
    button.addEventListener("click", () => {
        const groupElement = button.closest("[data-axis-group]");
        const group = groupElement.dataset.axisGroup;
        for (const sibling of groupElement.querySelectorAll(".axis-segment-button")) {
            const isActive = sibling === button;
            sibling.classList.toggle("is-active", isActive);
            sibling.setAttribute("aria-pressed", String(isActive));
        }

        const axisKey = group.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        axisModes[axisKey] = button.dataset.axis;
        rerenderSegmentGroup(group);
    });
}

function chartForGroup(group) {
    if (group === "single-distribution") return distributionChart;
    if (group === "single-timing") return timingChart;
    if (group === "mixed-distribution") return mixedDistributionChart;
    if (group === "mixed-timing") return mixedTimingChart;
    return null;
}

function chartUsesCompactText(group) {
    const stage = document.querySelector(`[data-chart-stage="${group}"]`);
    return window.matchMedia("(max-width: 767px)").matches && stage?.classList.contains("is-fit");
}

function setChartTextSize(options, compact) {
    const tickSize = compact ? 9 : 12;
    const axisTitleSize = compact ? 10 : 12;
    const tooltipSize = compact ? 10 : 12;

    for (const axis of [options.scales.x, options.scales.y]) {
        axis.ticks.font = { ...(axis.ticks.font || {}), size: tickSize };
        axis.title.font = { ...(axis.title.font || {}), size: axisTitleSize };
    }
    options.plugins.tooltip.titleFont = { ...(options.plugins.tooltip.titleFont || {}), size: tooltipSize };
    options.plugins.tooltip.bodyFont = { ...(options.plugins.tooltip.bodyFont || {}), size: tooltipSize };
}

function setMixedDistributionTickDensity(options, barCount, compact) {
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    const showEveryOtherTick = isMobile && barCount >= (compact ? 6 : 7);
    options.scales.x.ticks.autoSkip = false;
    options.scales.x.ticks.callback = function (value, index) {
        if (showEveryOtherTick && index % 2 !== 0) return "";
        return this.getLabelForValue(value);
    };
}

for (const button of elements.zoomButtons) {
    button.addEventListener("click", () => {
        const groupElement = button.closest("[data-zoom-group]");
        const group = groupElement.dataset.zoomGroup;
        for (const sibling of groupElement.querySelectorAll(".zoom-segment-button")) {
            const isActive = sibling === button;
            sibling.classList.toggle("is-active", isActive);
            sibling.setAttribute("aria-pressed", String(isActive));
        }

        const stage = document.querySelector(`[data-chart-stage="${group}"]`);
        const chartCard = stage.closest(".chart-card");
        const useFitView = button.dataset.zoom === "fit";
        if (useFitView && !stage.classList.contains("is-fit")) {
            const chartWrap = stage.querySelector(".chart-wrap");
            const width = chartWrap.getBoundingClientRect().width;
            const height = chartWrap.getBoundingClientRect().height;
            if (width > 0 && height > 0) stage.style.setProperty("--chart-aspect-ratio", String(width / height));
        }
        stage.classList.toggle("is-fit", useFitView);
        chartCard.classList.toggle("is-fit-view", useFitView);

        requestAnimationFrame(() => {
            const chart = chartForGroup(group);
            // if (chart) chart.resize();
            if (chart) {
                setChartTextSize(chart.options, useFitView);
                if (group === "mixed-distribution") {
                    setMixedDistributionTickDensity(chart.options, chart.data.datasets[0].data.length, useFitView);
                }
                chart.resize();
                chart.update("none");
            }
        });
    });
}

elements.wishType.addEventListener("change", () => {
    updateConditionalFields();
    clearDistributionResult();
    clearTimingResult();
});
elements.analysisMode.addEventListener("change", updateAnalysisMode);
for (const typeSelect of [elements.mixedFirstType, elements.mixedSecondType]) {
    typeSelect.addEventListener("pointerdown", rememberMixedTypes);
}
window.addEventListener("pageshow", rememberMixedTypes);
elements.mixedFirstType.addEventListener("change", () => handleMixedTypeChange("first"));
elements.mixedSecondType.addEventListener("change", () => handleMixedTypeChange("second"));

for (const input of [elements.pityCount, elements.guaranteed, elements.radianceCount, elements.fatePoint]) {
    input.addEventListener("input", () => {
        clearDistributionResult();
        clearTimingResult();
    });
}
elements.pullCount.addEventListener("input", clearDistributionResult);
elements.targetCount.addEventListener("input", clearTimingResult);

for (const input of [
    elements.mixedFirstH, elements.mixedFirstG, elements.mixedFirstSpecial, elements.mixedFirstTarget,
    elements.mixedSecondH, elements.mixedSecondG, elements.mixedSecondSpecial, elements.mixedSecondTarget
]) {
    input.addEventListener("input", () => {
        clearMixedDistributionResult();
        clearMixedTimingResult();
    });
}
elements.mixedPullCount.addEventListener("input", clearMixedDistributionResult);

bindIntegerNormalization(elements.pityCount, 0, () => elements.wishType.value === "weapon" ? 76 : 89);
bindIntegerNormalization(elements.pullCount, 0, MAX_SINGLE_PULLS);
bindIntegerNormalization(elements.targetCount, 1, () => maximumTargetCopies(elements.wishType.value));
bindIntegerNormalization(elements.mixedFirstH, 0, () => elements.mixedFirstType.value === "weapon" ? 76 : 89);
bindIntegerNormalization(elements.mixedSecondH, 0, () => elements.mixedSecondType.value === "weapon" ? 76 : 89);
bindIntegerNormalization(elements.mixedFirstTarget, 1, () => maximumTargetCopies(elements.mixedFirstType.value));
bindIntegerNormalization(elements.mixedSecondTarget, 1, () => maximumTargetCopies(elements.mixedSecondType.value));
bindIntegerNormalization(elements.mixedPullCount, 0, MAX_MIXED_PULLS);

for (const resourceInput of [
    elements.resourceFate, elements.resourcePrimogem, elements.resourceCrystal, elements.resourceStarlight,
    elements.mixedResourceFate, elements.mixedResourcePrimogem, elements.mixedResourceCrystal, elements.mixedResourceStarlight
]) {
    bindIntegerNormalization(resourceInput, 0, Number.MAX_SAFE_INTEGER);
}

elements.pullCountLabel.dataset.manualLabel = "祈願回数";
setupResourceDetails({
    toggle: elements.resourceToggle,
    panel: elements.resourceDetails,
    pullInput: elements.pullCount,
    pullLabel: elements.pullCountLabel,
    inputs: {
        fate: elements.resourceFate,
        primogem: elements.resourcePrimogem,
        crystal: elements.resourceCrystal,
        starlight: elements.resourceStarlight,
        expectedStarlight: elements.resourceExpectedStarlight
    },
    clearResult: clearDistributionResult
});

elements.mixedPullCountLabel.dataset.manualLabel = "合計祈願回数";
setupResourceDetails({
    toggle: elements.mixedResourceToggle,
    panel: elements.mixedResourceDetails,
    pullInput: elements.mixedPullCount,
    pullLabel: elements.mixedPullCountLabel,
    inputs: {
        fate: elements.mixedResourceFate,
        primogem: elements.mixedResourcePrimogem,
        crystal: elements.mixedResourceCrystal,
        starlight: elements.mixedResourceStarlight,
        expectedStarlight: elements.mixedResourceExpectedStarlight
    },
    clearResult: clearMixedDistributionResult
});

document.addEventListener("click", event => {
    const selectedPopover = event.target.closest(".help-popover");
    for (const popover of document.querySelectorAll(".help-popover[open]")) {
        if (popover !== selectedPopover) popover.open = false;
    }
});

elements.distributionButton.addEventListener("click", () => {
    try {
        if (typeof Chart === "undefined") throw new Error("グラフ機能を読み込めませんでした。通信環境を確認して再読み込みしてください。");
        const config = readConfig();
        const pulls = readInteger(elements.pullCount, 0, MAX_SINGLE_PULLS, "祈願回数");
        elements.distributionMessage.textContent = "計算しています…";
        const distribution = calculateDisplayDistribution(pulls, config);
        distributionCache = { result: distribution, pulls, config };
        renderDistributionChart(distribution, pulls, config);
    } catch (error) {
        showError(elements.distributionMessage, error);
    }
});

elements.timingButton.addEventListener("click", () => {
    try {
        if (typeof Chart === "undefined") throw new Error("グラフ機能を読み込めませんでした。通信環境を確認して再読み込みしてください。");
        const config = readConfig();
        const targetCount = readInteger(elements.targetCount, 1, maximumTargetCopies(config.type), "目標獲得数");
        elements.timingMessage.textContent = "最大保証回数まで計算しています…";
        const arrival = calculateArrivalDistribution(targetCount, config);
        timingCache = { arrival, targetCount, config };
        renderTimingChart(arrival, targetCount, config);
    } catch (error) {
        showError(elements.timingMessage, error);
    }
});

elements.mixedDistributionButton.addEventListener("click", () => {
    try {
        if (typeof Chart === "undefined") throw new Error("グラフ機能を読み込めませんでした。通信環境を確認して再読み込みしてください。");
        const { firstConfig, secondConfig, firstTarget, secondTarget } = readMixedInputs();
        const pulls = readInteger(elements.mixedPullCount, 0, MAX_MIXED_PULLS, "合計祈願回数");
        elements.mixedDistributionMessage.textContent = "獲得数分布を計算しています…";
        const result = calculateMixedDistribution(pulls, firstTarget, secondTarget, firstConfig, secondConfig);
        mixedDistributionCache = { result, pulls, firstTarget, secondTarget, firstConfig, secondConfig };
        renderMixedDistributionChart(result, pulls, firstTarget, secondTarget, firstConfig, secondConfig);
    } catch (error) {
        showError(elements.mixedDistributionMessage, error);
    }
});

elements.mixedTimingButton.addEventListener("click", () => {
    try {
        if (typeof Chart === "undefined") throw new Error("グラフ機能を読み込めませんでした。通信環境を確認して再読み込みしてください。");
        const { firstConfig, secondConfig, firstTarget, secondTarget } = readMixedInputs();
        elements.mixedTimingMessage.textContent = "最大保証回数まで計算しています…";
        const firstArrival = calculateArrivalDistribution(firstTarget, firstConfig);
        const secondArrival = calculateArrivalDistribution(secondTarget, secondConfig);
        const completion = convolveArrivalDistributions(firstArrival, secondArrival);
        mixedTimingCache = { completion, firstTarget, secondTarget, firstConfig, secondConfig };
        renderMixedTimingChart(completion, firstTarget, secondTarget, firstConfig, secondConfig);
    } catch (error) {
        showError(elements.mixedTimingMessage, error);
    }
});

// Keep both analyses available without losing the user's inputs.
const guide = document.querySelector("dialog");
document.querySelector("#guide").onclick = () => guide.showModal();
document.querySelector("nav a").onclick = () => document.querySelector("#references").open = true;
let kind = "count";
function showAnalysis() {
    const mode = elements.analysisMode.value;
    for (const button of document.querySelectorAll("[data-mode], [data-kind]")) {
        button.setAttribute("aria-pressed", String(button.dataset.mode === mode || button.dataset.kind === kind));
    }
    updateAnalysisMode();
    for (const section of document.querySelectorAll(".results section")) {
        if (!section.getAttribute("aria-labelledby").endsWith(kind + "-title")) section.hidden = true;
    }
    const active = document.querySelector(".results section:not([hidden])");
    if (active.querySelector(".chart-card").hidden) active.querySelector("button[id$='-button']").click();
}
for (const button of document.querySelectorAll("[data-mode], [data-kind]")) {
    button.onclick = () => {
        if (button.dataset.mode) elements.analysisMode.value = button.dataset.mode;
        else kind = button.dataset.kind;
        showAnalysis();
    };
}
document.querySelector("#reset").onclick = () => {
    const visible = document.querySelector("aside section:not([hidden])");
    for (const field of visible.querySelectorAll("select,input")) {
        if (field.tagName === "INPUT") field.value = field.defaultValue;
        else field.selectedIndex = Math.max(0,Array.from(field.options).findIndex(o => o.defaultSelected));
    }
    if (elements.analysisMode.value === "single") {
        updateConditionalFields();
        clearDistributionResult();
        clearTimingResult();
    } else {
        updateMixedTypeFields();
        rememberMixedTypes();
        clearMixedDistributionResult();
        clearMixedTimingResult();
    }
    showAnalysis();
};
document.querySelector("main").addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target.matches("input")) {
        event.target.blur();
        document.querySelector(".results section:not([hidden]) button[id$='-button']").click();
    }
});
if (typeof Chart !== "undefined") {
    Chart.register({
        id: "barPercentages",
        afterDatasetsDraw(chart) {
            if (chart.config.type !== "bar") return;
            const bars = chart.getDatasetMeta(0).data;
            if (chart.chartArea.width / bars.length < 53) return;
            const ctx = chart.ctx;
            ctx.save();
            ctx.fillStyle = "#235257";
            ctx.font = "600 12px Arial";
            ctx.textAlign = "center";
            bars.forEach((bar,i) => {
                const v = chart.data.datasets[0].data[i];
                ctx.fillText(v > 0 && v < 0.01 ? "<0.01%" : +v.toFixed(2) + "%",bar.x,bar.y-7);
            });
            ctx.restore();
        }
    });
}
const storageKey = "wish_probability_analysis.inputs.v1";
const inputFields = Array.from(document.querySelectorAll("main input, main select"));
const resourceToggles = [elements.resourceToggle, elements.mixedResourceToggle];

function saveInputs() {
    const values = Object.fromEntries(inputFields.map(field => [field.id, field.value]));
    const expanded = resourceToggles.filter(button => button.getAttribute("aria-expanded") === "true")
        .map(button => button.id);
    try {
        localStorage.setItem(storageKey, JSON.stringify({ values, expanded, kind }));
    } catch {
        // Storage may be unavailable for local files or private browsing.
    }
}

function restoreInputs() {
    let saved;
    try {
        saved = JSON.parse(localStorage.getItem(storageKey));
    } catch {
        // Continue with the defaults if the saved data cannot be read.
    }
    const values = saved?.values;
    function restoreSelect(field) {
        const value = values?.[field.id];
        if (Array.from(field.options).some(option => option.value === value)) field.value = value;
    }

    // Set the types first so the limits and special options match the saved values.
    const types = [elements.analysisMode, elements.wishType, elements.mixedFirstType, elements.mixedSecondType];
    types.forEach(restoreSelect);
    if (elements.mixedFirstType.value === elements.mixedSecondType.value) {
        elements.mixedSecondType.value = elements.mixedFirstType.value === "weapon" ? "character" : "weapon";
    }
    updateConditionalFields();
    updateMixedTypeFields();
    rememberMixedTypes();
    for (const field of inputFields) {
        if (types.includes(field)) continue;
        if (field.tagName === "SELECT") {
            restoreSelect(field);
            continue;
        }
        const value = values?.[field.id];
        if (typeof value !== "string" || !value.trim() || !Number.isFinite(Number(value))) continue;
        field.value = value;
        const max = field.max ? Number(field.max) : Number.MAX_SAFE_INTEGER;
        if (field.step === "any") normalizeRealInput(field, Number(field.min), max);
        else normalizeIntegerInput(field, Number(field.min), max);
    }
    if (saved?.kind === "timing") kind = "timing";
    for (const toggle of resourceToggles) {
        if (Array.isArray(saved?.expanded) && saved.expanded.includes(toggle.id)) toggle.click();
    }
}

restoreInputs();
showAnalysis();
const workspace = document.querySelector(".workspace");
workspace.addEventListener("input", event => {
    if (event.target.matches("input")) saveInputs();
});
workspace.addEventListener("change", saveInputs);
workspace.addEventListener("click", event => {
    if (event.target.closest("button")) saveInputs();
});
