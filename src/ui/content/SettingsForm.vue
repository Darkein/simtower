<script setup lang="ts">
import { settings } from '../../storage/settings.ts'
import CheckBox from '../parts/CheckBox.vue'
import VolumeSlider from '../parts/VolumeSlider.vue'
</script>

<template>
  <VolumeSlider v-model="settings.musicVolume" label="Musique" data-test="music" />
  <VolumeSlider v-model="settings.effectsVolume" label="Effets et ambiance" data-test="effects" />
  <CheckBox v-model="settings.reduceMotion" label="Réduire les animations" data-test="reduce-motion" />
  <CheckBox v-model="settings.slowOnIncident" label="Revenir en ×1 lors d'un incident" data-test="slow-on-incident" />
</template>
