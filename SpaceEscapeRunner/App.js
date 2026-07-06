import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Dimensions,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SCREEN_WIDTH = Dimensions.get('window').width;

const SHIP_WIDTH = 60;
const SHIP_HEIGHT = 60;
const MOVE_STEP = 30;

const ASTEROID_SIZE = 44;
const ASTEROID_SPEED = 6;
const TICK_RATE = 50;

const HIGH_SCORE_KEY = '@space_escape_runner_high_score';

export default function App() {
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [gameAreaHeight, setGameAreaHeight] = useState(0);

  // Numeric state still drives collision math (the "source of truth")
  const [shipX, setShipX] = useState(SCREEN_WIDTH / 2 - SHIP_WIDTH / 2);
  const [asteroidX, setAsteroidX] = useState(0);
  const [asteroidY, setAsteroidY] = useState(0);

  // Animated values drive what's actually drawn on screen (smoothness)
  const shipXAnim = useRef(new Animated.Value(shipX)).current;
  const asteroidRotation = useRef(new Animated.Value(0)).current;

  const shipXRef = useRef(shipX);
  const asteroidXRef = useRef(asteroidX);
  const asteroidYRef = useRef(asteroidY);
  const gameAreaHeightRef = useRef(gameAreaHeight);
  const intervalRef = useRef(null);

  useEffect(() => { shipXRef.current = shipX; }, [shipX]);
  useEffect(() => { asteroidXRef.current = asteroidX; }, [asteroidX]);
  useEffect(() => { asteroidYRef.current = asteroidY; }, [asteroidY]);
  useEffect(() => { gameAreaHeightRef.current = gameAreaHeight; }, [gameAreaHeight]);

  // Continuous spinning animation for the asteroid — purely visual, loops forever
  useEffect(() => {
    Animated.loop(
      Animated.timing(asteroidRotation, {
        toValue: 1,
        duration: 3000,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const savedValue = await AsyncStorage.getItem(HIGH_SCORE_KEY);
        if (savedValue !== null) setHighScore(parseInt(savedValue, 10));
      } catch (error) {
        console.log('Failed to load high score:', error);
      }
    };
    loadHighScore();
  }, []);

  useEffect(() => {
    if (gameOver && score > highScore) {
      setHighScore(score);
      const saveHighScore = async () => {
        try {
          await AsyncStorage.setItem(HIGH_SCORE_KEY, score.toString());
        } catch (error) {
          console.log('Failed to save high score:', error);
        }
      };
      saveHighScore();
    }
  }, [gameOver]);

  const getRandomX = () => Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE);

  const handleStartGame = () => {
    const centerX = SCREEN_WIDTH / 2 - SHIP_WIDTH / 2;
    setScore(0);
    setGameOver(false);
    setShipX(centerX);
    shipXAnim.setValue(centerX); // snap animated value instantly on reset
    setAsteroidX(getRandomX());
    setAsteroidY(0);
    setIsPlaying(true);
  };

  // Smoothly animate the ship to its new X position instead of snapping
  const animateShipTo = (newX) => {
    setShipX(newX);
    Animated.timing(shipXAnim, {
      toValue: newX,
      duration: 120,
      useNativeDriver: false, // 'left' isn't supported by the native driver
    }).start();
  };

  const moveLeft = () => {
    const newX = Math.max(shipXRef.current - MOVE_STEP, 0);
    animateShipTo(newX);
  };

  const moveRight = () => {
    const maxX = SCREEN_WIDTH - SHIP_WIDTH;
    const newX = Math.min(shipXRef.current + MOVE_STEP, maxX);
    animateShipTo(newX);
  };

  const checkCollision = (aX, aY, sX, sY) => {
    const horizontalOverlap = aX < sX + SHIP_WIDTH && aX + ASTEROID_SIZE > sX;
    const verticalOverlap = aY < sY + SHIP_HEIGHT && aY + ASTEROID_SIZE > sY;
    return horizontalOverlap && verticalOverlap;
  };

  useEffect(() => {
    if (!isPlaying) return;

    intervalRef.current = setInterval(() => {
      const currentHeight = gameAreaHeightRef.current;
      if (currentHeight === 0) return;

      const newY = asteroidYRef.current + ASTEROID_SPEED;
      const shipY = currentHeight - SHIP_HEIGHT - 20;

      const hit = checkCollision(asteroidXRef.current, newY, shipXRef.current, shipY);

      if (hit) {
        setGameOver(true);
        setIsPlaying(false);
        clearInterval(intervalRef.current);
        return;
      }

      if (newY > currentHeight) {
        setAsteroidY(0);
        setAsteroidX(getRandomX());
        setScore((prev) => prev + 1);
      } else {
        setAsteroidY(newY);
      }
    }, TICK_RATE);

    return () => clearInterval(intervalRef.current);
  }, [isPlaying]);

  const spin = asteroidRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <LinearGradient colors={['#0B0E23', '#1B1F4B', '#2D1B4E']} style={styles.gradientBg}>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />

        <Text style={styles.title}>Space Escape Runner</Text>

        <View style={styles.scoreRow}>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>SCORE</Text>
            <Text style={styles.scoreValue}>{score}</Text>
          </View>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>BEST</Text>
            <Text style={styles.highScoreValue}>{highScore}</Text>
          </View>
        </View>

        <TouchableOpacity activeOpacity={0.85} onPress={handleStartGame}>
          <LinearGradient colors={['#7B61FF', '#5B5FEF']} style={styles.button}>
            <Text style={styles.buttonText}>
              {isPlaying ? 'Restart' : gameOver ? 'Play Again' : 'Start Game'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        <View
          style={styles.gameArea}
          onLayout={(e) => setGameAreaHeight(e.nativeEvent.layout.height)}
        >
          {isPlaying && (
            <Animated.View
              style={[
                styles.asteroid,
                { left: asteroidX, top: asteroidY, transform: [{ rotate: spin }] },
              ]}
            >
              <View style={styles.crater1} />
              <View style={styles.crater2} />
              <View style={styles.crater3} />
            </Animated.View>
          )}

          <Animated.View style={[styles.spaceship, { left: shipXAnim }]}>
            <View style={styles.shipGlow} />
            <View style={styles.shipNose} />
            <View style={styles.shipBody}>
              <View style={styles.cockpit} />
            </View>
            <View style={styles.shipWingLeft} />
            <View style={styles.shipWingRight} />
            <View style={styles.thrusterFlame} />
          </Animated.View>

          {gameOver && (
            <LinearGradient
              colors={['rgba(11,14,35,0.95)', 'rgba(45,27,78,0.95)']}
              style={styles.gameOverOverlay}
            >
              <Text style={styles.gameOverText}>GAME OVER</Text>
              <Text style={styles.finalScoreText}>Final Score: {score}</Text>
              {score >= highScore && score > 0 && (
                <Text style={styles.newRecordText}>🏆 New High Score!</Text>
              )}
            </LinearGradient>
          )}
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.controlButton, !isPlaying && styles.controlButtonDisabled]}
            onPress={moveLeft}
            disabled={!isPlaying}
          >
            <Text style={styles.controlButtonText}>◀</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlButton, !isPlaying && styles.controlButtonDisabled]}
            onPress={moveRight}
            disabled={!isPlaying}
          >
            <Text style={styles.controlButtonText}>▶</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBg: { flex: 1 },
  container: { flex: 1, alignItems: 'center', paddingTop: 40 },
  title: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 18,
    letterSpacing: 1,
    textShadowColor: '#5B5FEF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  scoreRow: { flexDirection: 'row', gap: 12, marginBottom: 18 },
  scoreBox: {
    backgroundColor: 'rgba(27,31,59,0.7)',
    paddingVertical: 14,
    paddingHorizontal: 26,
    borderRadius: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(91,95,239,0.4)',
  },
  scoreLabel: { fontSize: 12, color: '#8A8FB9', marginBottom: 4, letterSpacing: 1 },
  scoreValue: { fontSize: 34, fontWeight: 'bold', color: '#00E5FF' },
  highScoreValue: { fontSize: 34, fontWeight: 'bold', color: '#FFD700' },
  button: {
    paddingVertical: 15,
    paddingHorizontal: 46,
    borderRadius: 30,
    marginBottom: 18,
    shadowColor: '#5B5FEF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  gameArea: {
    width: '100%',
    flex: 1,
    borderTopWidth: 1,
    borderColor: 'rgba(91,95,239,0.3)',
    position: 'relative',
    overflow: 'hidden',
  },
  spaceship: { position: 'absolute', bottom: 20, width: SHIP_WIDTH, height: SHIP_HEIGHT, alignItems: 'center' },
  shipGlow: {
    position: 'absolute',
    top: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#00E5FF',
    opacity: 0.25,
  },
  shipNose: {
    width: 0, height: 0,
    borderLeftWidth: 14, borderRightWidth: 14, borderBottomWidth: 20,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
    borderBottomColor: '#00E5FF',
  },
  shipBody: {
    width: 32, height: 32,
    backgroundColor: '#7B61FF',
    borderRadius: 8,
    marginTop: -2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cockpit: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#0B0E23' },
  shipWingLeft: {
    position: 'absolute', bottom: 8, left: -4,
    width: 16, height: 22, backgroundColor: '#FF5E7E', borderRadius: 5,
    transform: [{ rotate: '-25deg' }],
  },
  shipWingRight: {
    position: 'absolute', bottom: 8, right: -4,
    width: 16, height: 22, backgroundColor: '#FF5E7E', borderRadius: 5,
    transform: [{ rotate: '25deg' }],
  },
  thrusterFlame: {
    position: 'absolute', bottom: -8, width: 10, height: 14,
    backgroundColor: '#FFA500', borderRadius: 5, opacity: 0.85,
  },
  asteroid: {
    position: 'absolute',
    width: ASTEROID_SIZE, height: ASTEROID_SIZE,
    borderRadius: ASTEROID_SIZE / 2,
    backgroundColor: '#9C7B52',
    borderWidth: 3, borderColor: '#5C4A30',
  },
  crater1: { position: 'absolute', top: 8, left: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: '#5C4A30', opacity: 0.6 },
  crater2: { position: 'absolute', bottom: 10, right: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: '#5C4A30', opacity: 0.6 },
  crater3: { position: 'absolute', top: 18, right: 14, width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#5C4A30', opacity: 0.5 },
  gameOverOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center',
  },
  gameOverText: { fontSize: 34, fontWeight: 'bold', color: '#FF5E7E', marginBottom: 10, letterSpacing: 2 },
  finalScoreText: { fontSize: 19, color: '#FFFFFF' },
  newRecordText: { fontSize: 17, color: '#FFD700', marginTop: 10, fontWeight: '600' },
  controls: {
    flexDirection: 'row', justifyContent: 'space-between',
    width: '100%', paddingHorizontal: 40, paddingVertical: 22,
  },
  controlButton: {
    backgroundColor: 'rgba(27,31,59,0.8)',
    width: 64, height: 64, borderRadius: 32,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#5B5FEF',
  },
  controlButtonDisabled: { opacity: 0.35 },
  controlButtonText: { color: '#FFFFFF', fontSize: 26, fontWeight: '700' },
});