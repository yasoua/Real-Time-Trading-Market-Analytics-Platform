// Centralized pattern detection utilities

class PatternDetection {
    // Detect swing highs
    static detectSwingHighs(candles, range = 3) {
        if (candles.length < range * 2 + 1) {
            return []
        }

        const swingHighs = []

        for (let i = range; i < candles.length - range; i++) {
            let isSwingHigh = true

            // Check left side
            for (let j = 1; j <= range; j++) {
                if (candles[i].high <= candles[i - j].high) {
                    isSwingHigh = false
                    break
                }
            }

            // Check right side
            if (isSwingHigh) {
                for (let j = 1; j <= range; j++) {
                    if (candles[i].high <= candles[i + j].high) {
                        isSwingHigh = false
                        break
                    }
                }
            }

            if (isSwingHigh) {
                swingHighs.push(i)
            }
        }

        return swingHighs
    }

    // Detect swing lows
    static detectSwingLows(candles, range = 3) {
        if (candles.length < range * 2 + 1) {
            return []
        }

        const swingLows = []

        for (let i = range; i < candles.length - range; i++) {
            let isSwingLow = true

            // Check left side
            for (let j = 1; j <= range; j++) {
                if (candles[i].low >= candles[i - j].low) {
                    isSwingLow = false
                    break
                }
            }

            // Check right side
            if (isSwingLow) {
                for (let j = 1; j <= range; j++) {
                    if (candles[i].low >= candles[i + j].low) {
                        isSwingLow = false
                        break
                    }
                }
            }

            if (isSwingLow) {
                swingLows.push(i)
            }
        }

        return swingLows
    }

    // Detect support and resistance levels
    static detectSupportResistance(candles, minTouches = 2, tolerance = 0.01) {
        const swingHighs = this.detectSwingHighs(candles)
        const swingLows = this.detectSwingLows(candles)

        const levels = []

        // Group swing highs by price level
        const resistanceLevels = this.groupByPriceLevel(
            swingHighs.map((i) => ({ index: i, price: candles[i].high })),
            tolerance,
        )

        // Group swing lows by price level
        const supportLevels = this.groupByPriceLevel(
            swingLows.map((i) => ({ index: i, price: candles[i].low })),
            tolerance,
        )

        // Filter levels with minimum touches
        resistanceLevels.forEach((level) => {
            if (level.touches >= minTouches) {
                levels.push({
                    type: "resistance",
                    price: level.avgPrice,
                    touches: level.touches,
                    strength: level.touches / swingHighs.length,
                    indices: level.indices,
                })
            }
        })

        supportLevels.forEach((level) => {
            if (level.touches >= minTouches) {
                levels.push({
                    type: "support",
                    price: level.avgPrice,
                    touches: level.touches,
                    strength: level.touches / swingLows.length,
                    indices: level.indices,
                })
            }
        })

        return levels.sort((a, b) => b.strength - a.strength)
    }

    // Group swing points by price level
    static groupByPriceLevel(swingPoints, tolerance) {
        const groups = []

        swingPoints.forEach((point) => {
            let addedToGroup = false

            for (const group of groups) {
                const priceDiff = Math.abs(point.price - group.avgPrice) / group.avgPrice
                if (priceDiff <= tolerance) {
                    group.prices.push(point.price)
                    group.indices.push(point.index)
                    group.touches++
                    group.avgPrice = group.prices.reduce((a, b) => a + b, 0) / group.prices.length
                    addedToGroup = true
                    break
                }
            }

            if (!addedToGroup) {
                groups.push({
                    prices: [point.price],
                    indices: [point.index],
                    avgPrice: point.price,
                    touches: 1,
                })
            }
        })

        return groups
    }

    // Detect chart patterns (triangles, flags, etc.)
    static detectTriangles(candles, minSwings = 4) {
        const swingHighs = this.detectSwingHighs(candles)
        const swingLows = this.detectSwingLows(candles)

        if (swingHighs.length < 2 || swingLows.length < 2) return []

        const patterns = []

        // Ascending triangle
        const recentHighs = swingHighs.slice(-3)
        const recentLows = swingLows.slice(-3)

        if (recentHighs.length >= 2 && recentLows.length >= 2) {
            // Check for horizontal resistance and ascending support
            const highPrices = recentHighs.map((i) => candles[i].high)
            const lowPrices = recentLows.map((i) => candles[i].low)

            const resistanceFlat = this.isHorizontalLevel(highPrices, 0.01)
            const supportAscending = this.isAscendingLevel(lowPrices)

            if (resistanceFlat && supportAscending) {
                patterns.push({
                    type: "ascending_triangle",
                    resistance: Math.max(...highPrices),
                    support: lowPrices,
                    confidence: 0.7,
                })
            }

            // Descending triangle
            const resistanceDescending = this.isDescendingLevel(highPrices)
            const supportFlat = this.isHorizontalLevel(lowPrices, 0.01)

            if (resistanceDescending && supportFlat) {
                patterns.push({
                    type: "descending_triangle",
                    resistance: highPrices,
                    support: Math.min(...lowPrices),
                    confidence: 0.7,
                })
            }

            // Symmetrical triangle
            if (resistanceDescending && supportAscending) {
                patterns.push({
                    type: "symmetrical_triangle",
                    resistance: highPrices,
                    support: lowPrices,
                    confidence: 0.6,
                })
            }
        }

        return patterns
    }

    // Check if price levels are horizontal
    static isHorizontalLevel(prices, tolerance = 0.01) {
        if (prices.length < 2) return false

        const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length
        return prices.every((price) => Math.abs(price - avgPrice) / avgPrice <= tolerance)
    }

    // Check if price levels are ascending
    static isAscendingLevel(prices) {
        if (prices.length < 2) return false

        for (let i = 1; i < prices.length; i++) {
            if (prices[i] <= prices[i - 1]) return false
        }
        return true
    }

    // Check if price levels are descending
    static isDescendingLevel(prices) {
        if (prices.length < 2) return false

        for (let i = 1; i < prices.length; i++) {
            if (prices[i] >= prices[i - 1]) return false
        }
        return true
    }

    // Detect head and shoulders pattern
    static detectHeadAndShoulders(candles) {
        const swingHighs = this.detectSwingHighs(candles, 5)
        const swingLows = this.detectSwingLows(candles, 5)

        if (swingHighs.length < 3 || swingLows.length < 2) return []

        const patterns = []
        const recentHighs = swingHighs.slice(-3)
        const recentLows = swingLows.slice(-2)

        // Check for head and shoulders pattern
        if (recentHighs.length === 3 && recentLows.length === 2) {
            const [leftShoulder, head, rightShoulder] = recentHighs.map((i) => candles[i].high)
            const [leftTrough, rightTrough] = recentLows.map((i) => candles[i].low)

            // Head should be higher than both shoulders
            // Shoulders should be roughly equal
            // Troughs should be roughly equal (neckline)
            if (head > leftShoulder && head > rightShoulder) {
                const shoulderDiff = Math.abs(leftShoulder - rightShoulder) / Math.max(leftShoulder, rightShoulder)
                const troughDiff = Math.abs(leftTrough - rightTrough) / Math.max(leftTrough, rightTrough)

                if (shoulderDiff < 0.05 && troughDiff < 0.03) {
                    patterns.push({
                        type: "head_and_shoulders",
                        leftShoulder,
                        head,
                        rightShoulder,
                        neckline: (leftTrough + rightTrough) / 2,
                        confidence: 0.8,
                    })
                }
            }
        }

        return patterns
    }

    // Detect double top/bottom patterns
    static detectDoubleTopBottom(candles) {
        const swingHighs = this.detectSwingHighs(candles, 5)
        const swingLows = this.detectSwingLows(candles, 5)

        const patterns = []

        // Double top
        if (swingHighs.length >= 2) {
            const recentHighs = swingHighs.slice(-2)
            const [first, second] = recentHighs.map((i) => candles[i].high)
            const priceDiff = Math.abs(first - second) / Math.max(first, second)

            if (priceDiff < 0.02) {
                // Within 2%
                patterns.push({
                    type: "double_top",
                    firstTop: first,
                    secondTop: second,
                    confidence: 0.7,
                })
            }
        }

        // Double bottom
        if (swingLows.length >= 2) {
            const recentLows = swingLows.slice(-2)
            const [first, second] = recentLows.map((i) => candles[i].low)
            const priceDiff = Math.abs(first - second) / Math.max(first, second)

            if (priceDiff < 0.02) {
                // Within 2%
                patterns.push({
                    type: "double_bottom",
                    firstBottom: first,
                    secondBottom: second,
                    confidence: 0.7,
                })
            }
        }

        return patterns
    }
}

export default PatternDetection
