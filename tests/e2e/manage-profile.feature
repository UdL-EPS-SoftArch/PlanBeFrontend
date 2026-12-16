Feature: Gestionar mi perfil
  Como usuario quiero elegir mis intereses y decidir qué datos personales ve el resto.

  Background:
    Given I register the user "perfil" with password "Azqw4321"
    And I am signed in as the user "perfil"

  Scenario: Elijo intereses y aparecen en mi perfil
    When I open my profile and start editing it
    And I select the interest "Running"
    And I save my profile
    Then my profile should show the interest "Running"

  Scenario: Oculto mi edad y género al resto de personas
    When I open my profile and start editing it
    And I set my birth date to "1995-05-10" and my gender to "Mujer"
    And I hide my personal data
    And I save my profile
    Then I should still see my age on my profile
    When another user opens the profile of "perfil"
    Then they should not see the age nor the gender
