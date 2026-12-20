plugins {
    kotlin("jvm") version "1.9.24"
    `maven-publish`
}

group = "com.velvetrace"
version = "0.1.0"

repositories {
    mavenCentral()
}

dependencies {
    testImplementation(kotlin("test"))
}

kotlin {
    jvmToolchain(17)
}
