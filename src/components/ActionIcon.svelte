<script module lang="ts">
  const paths = {
    reply: "M8 4 2 10l6 6v-4c5 0 8 1 10 5 0-7-4-10-10-10Z",
    moderate: "M10 2 3 5v4q0 6 7 9 7-3 7-9V5Z",
    approve: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM6 10l3 3 5-6",
    edit: "m3 13 11-11 4 4L7 17l-5 1ZM12 4l4 4",
    delete: "M2 5h16M7 5V2h6v3M4 5l1 13h10l1-13M8 8v7m4-7v7",
    chevron: "m5 8 5 5 5-5",
  }
</script>

<script lang="ts">
  export let name: keyof typeof paths
</script>

<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"
  fill="none" stroke="currentColor" stroke-width="1.6"
  stroke-linecap="round" stroke-linejoin="round">
  <path d={paths[name]} />
</svg>
