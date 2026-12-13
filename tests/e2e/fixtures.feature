Feature: Fixtures de usuarios para E2E
  Los escenarios crean sus propios usuarios con contraseñas de 8 caracteres o más,
  así no dependen del orden de ejecución ni de datos previos.

  Scenario: Crear un organizador y un invitado
    Given I login as "demo" with password "Azqw4321"
    When I register the user "organizer" with password "password"
    And I register the user "guest" with password "password"
    Then the user "organizer" can login with password "password"
    And the user "guest" can login with password "password"
